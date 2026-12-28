import type { NextRequest } from "next/server";

import { requirePermission } from "@/lib/auth/authorization.server";
import {
  metricsInput,
  postInput,
  publicationInput,
  reviewInput,
  revision,
  selectedMonth,
  strategyInput,
  tabs,
  todayHelsinki,
  uuid,
} from "@/lib/content/planning";
import { WorkspaceConflict, WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";
export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, client, form, response) => {
      if (!context.active) throw new WorkspaceDenied();
      const org = context.active.id,
        actor = context.userId;
      for (const perm of ["management.read", "management.write"] as const) {
        const identity = await requirePermission(client, org, perm).catch(() => null);
        if (identity?.userId !== actor) throw new WorkspaceDenied();
      }
      const company = uuid.parse(form.company_id);
      const scoped = await client
        .from("crm_companies")
        .select("id")
        .eq("organization_id", org)
        .eq("id", company)
        .maybeSingle();
      if (scoped.error || scoped.data?.id !== company) throw new WorkspaceDenied();
      const id = uuid.parse(form.id);
      const meta = { updated_by: actor, updated_at: new Date().toISOString() };
      const target = (form.action.startsWith("strategy") ? "content_strategies" : "content_posts") as
        | "content_strategies"
        | "content_posts";
      if (form.action === "strategy-create" || form.action === "post-create") {
        const values = form.action === "strategy-create" ? strategyInput.parse(form) : postInput.parse(form);
        const result = await client
          .from(target)
          .insert({ ...values, id, organization_id: org, company_id: company, created_by: actor, updated_by: actor })
          .select("id,company_id,organization_id")
          .single();
        if (result.error?.code === "23505") throw new WorkspaceConflict();
        if (
          result.error ||
          result.data?.id !== id ||
          result.data.company_id !== company ||
          result.data.organization_id !== org
        )
          throw new WorkspaceUnavailable();
      } else {
        const version = revision.parse(form.revision);
        let update: Record<string, unknown>, allowed: string[] | undefined;
        if (form.action === "strategy-update") update = strategyInput.parse(form);
        else if (form.action === "post-update") {
          update = {
            ...postInput.parse(form),
            review_ref: "",
            approval_ref: "",
            rights_status: "pending",
            rights_ref: "",
          };
          allowed = ["draft", "review", "waiting"];
        } else if (form.action === "review") {
          const v = reviewInput.parse(form);
          update = { ...v, approval_ref: v.stage === "approved" ? v.approval_ref : "" };
          allowed = ["draft", "review", "waiting"];
        } else if (form.action === "publication") {
          const v = publicationInput.parse(form);
          if (v.published_on > todayHelsinki()) throw new WorkspaceConflict();
          update = { ...v, stage: "published" };
          allowed = ["approved"];
        } else if (form.action === "metrics") {
          update = metricsInput.parse(form);
          allowed = ["published"];
        } else if (form.action === "reopen") {
          update = { stage: "draft", review_ref: "", approval_ref: "", rights_status: "pending", rights_ref: "" };
          allowed = ["approved", "waiting", "cancelled"];
        } else throw new WorkspaceDenied();
        let query = client
          .from(target)
          .update({ ...update, ...meta, revision: version + 1 })
          .eq("organization_id", org)
          .eq("company_id", company)
          .eq("id", id)
          .eq("revision", version);
        if (allowed) query = query.in("stage", allowed);
        const result = await query.select("id,organization_id,company_id,revision").maybeSingle();
        if (result.error) throw new WorkspaceUnavailable();
        if (!result.data) throw new WorkspaceConflict();
        if (
          result.data.id !== id ||
          result.data.organization_id !== org ||
          result.data.company_id !== company ||
          result.data.revision !== version + 1
        )
          throw new WorkspaceUnavailable();
      }
      const url = new URL(response.headers.get("Location") ?? request.url);
      url.searchParams.set("tab", tabs.find((t) => t === form.return_tab) ?? "overview");
      url.searchParams.set("company", company);
      const month = selectedMonth.safeParse(form.return_month);
      if (month.success) url.searchParams.set("month", month.data);
      response.headers.set("Location", url.toString());
    },
    "/workspace/content",
  );
}
