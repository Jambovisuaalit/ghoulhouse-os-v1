import type { NextRequest } from "next/server";

import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization.server";
import {
  companyInput,
  contactInput,
  detailsInput,
  historyInput,
  idSchema,
  parseCompanyCsv,
} from "@/lib/crm/production";
import { optionalOpportunityId } from "@/lib/crm/workflow";
import { WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";

const operation = z.enum([
  "company",
  "import",
  "details",
  "review",
  "claim",
  "release",
  "contact",
  "edit-contact",
  "history",
]);

export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, client, form, response) => {
      if (!context.active) throw new WorkspaceDenied();
      const organization = context.active.id;
      const action = operation.parse(form.action);
      const permission = ["company", "import", "contact"].includes(action) ? "sales.create" : "sales.update";
      await requirePermission(client, organization, "sales.read").catch(() => {
        throw new WorkspaceDenied();
      });
      await requirePermission(client, organization, permission).catch(() => {
        throw new WorkspaceDenied();
      });
      if (action === "review") {
        await requirePermission(client, organization, "management.write").catch(() => {
          throw new WorkspaceDenied();
        });
      }
      const url = new URL(response.headers.get("Location") ?? request.url);
      const companyId = action === "company" || action === "import" ? null : idSchema.parse(form.company_id);
      const finish = (section: string, id?: string) => {
        url.pathname = `/workspace/crm/${section}`;
        url.searchParams.set("saved", "true");
        if (id) url.searchParams.set("id", id);
        response.headers.set("Location", url.toString());
      };
      if (action === "company") {
        const result = await client
          .from("crm_companies")
          .insert({
            ...companyInput.parse(form),
            organization_id: organization,
          })
          .select("id")
          .single();
        if (result.error?.code === "23505") {
          url.pathname = "/workspace/crm/create";
          url.searchParams.set("duplicate", "true");
          response.headers.set("Location", url.toString());
          return;
        }
        if (result.error || !result.data) throw new WorkspaceUnavailable();
        finish("company", idSchema.parse(result.data.id));
        return;
      }
      if (action === "import") {
        const rows = parseCompanyCsv(form.csv);
        const result = await client.rpc("gh_crm_import", { p_org: organization, p_rows: rows });
        if (result.error) throw new WorkspaceUnavailable();
        finish("duplicates", idSchema.parse(result.data));
        return;
      }
      if (!companyId) throw new WorkspaceDenied();
      const existing = await client
        .from("crm_companies")
        .select("id")
        .eq("organization_id", organization)
        .eq("id", companyId)
        .maybeSingle();
      if (existing.error || !existing.data) throw new WorkspaceDenied();
      if (action === "contact") {
        const result = await client
          .from("crm_contacts")
          .insert({
            ...contactInput.parse(form),
            organization_id: organization,
            company_id: companyId,
          })
          .select("id")
          .single();
        if (result.error || !result.data) throw new WorkspaceUnavailable();
      } else if (action === "edit-contact") {
        const result = await client
          .from("crm_contacts")
          .update(contactInput.parse(form))
          .eq("organization_id", organization)
          .eq("company_id", companyId)
          .eq("id", idSchema.parse(form.contact_id))
          .select("id")
          .single();
        if (result.error || !result.data) throw new WorkspaceUnavailable();
      } else if (action === "history") {
        const result = await client
          .from("crm_contact_history")
          .insert({
            ...historyInput.parse(form),
            opportunity_id: optionalOpportunityId.parse(form.opportunity_id),
            organization_id: organization,
            company_id: companyId,
          })
          .select("id")
          .single();
        if (result.error || !result.data) throw new WorkspaceUnavailable();
      } else {
        let changes: Record<string, string | boolean | number | null>;
        if (action === "details") {
          changes = detailsInput.parse({
            ...form,
            uusimaa: form.uusimaa === "on",
            projects_over_3000: form.projects_over_3000 === "on",
            decision_maker_verified: form.decision_maker_verified === "on",
          });
        } else if (action === "review") {
          changes = {
            status: z.enum(["OK", "HOLD", "EPÄSELVÄ"]).parse(form.status),
            status_evidence: z.string().trim().min(1).max(1000).parse(form.status_evidence),
          };
        } else {
          changes = { assigned_to: action === "claim" ? context.userId : null };
        }
        let query = client
          .from("crm_companies")
          .update(changes)
          .eq("organization_id", organization)
          .eq("id", companyId);
        if (action === "claim") query = query.is("assigned_to", null);
        if (action === "release") query = query.eq("assigned_to", context.userId);
        const result = await query.select("id").single();
        if (result.error || !result.data) throw new WorkspaceUnavailable();
      }
      finish("company", companyId);
    },
    "/workspace/crm/overview",
  );
}
