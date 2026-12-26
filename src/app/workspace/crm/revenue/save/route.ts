import type { NextRequest } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/authorization.server";
import { WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";

const id = z.string().uuid();
const requiredText = (max: number) => z.string().trim().min(1).max(max);
const actionSchema = z.enum(["prospect", "research", "verification", "review", "opportunity"]);
const source = z.string().trim().max(2000).url().refine((value) => /^https?:\/\/[^\s]+$/.test(value));

export async function POST(request: NextRequest) {
  return workspaceMutation(request, async (context, client, form, response) => {
    if (!context.active) throw new WorkspaceDenied();
    const organization_id = context.active.id;
    const action = actionSchema.parse(form.action);
    for (const permission of ["sales.read", action === "review" ? "management.write" : "sales.create"] as const) {
      await requirePermission(client, organization_id, permission).catch(() => { throw new WorkspaceDenied(); });
    }
    const prospect_id = action === "prospect" ? null : id.parse(form.prospect_id);
    const existing = prospect_id ? await client.from("prospects").select("id,company_id").eq("organization_id", organization_id).eq("id", prospect_id).maybeSingle() : null;
    if (prospect_id && (!existing?.data || existing.error)) throw new WorkspaceDenied();
    let result;
    switch (action) {
      case "prospect":
        result = await client.from("prospects").insert({
          organization_id, company_id: id.parse(form.company_id),
          next_action: z.string().trim().max(500).parse(form.next_action ?? ""),
        }).select("id").single();
        break;
      case "research":
        result = await client.from("prospect_research").insert({
          organization_id, prospect_id: id.parse(prospect_id),
          source_url: source.parse(form.source_url), finding: requiredText(2000).parse(form.finding),
        }).select("id").single();
        break;
      case "verification":
        result = await client.from("prospect_verifications").insert({
          organization_id, prospect_id: id.parse(prospect_id), research_id: id.parse(form.research_id),
          criterion: z.enum(["industry", "region", "employee_count", "project_value", "decision_maker"]).parse(form.criterion),
          result: z.enum(["confirmed", "rejected", "unknown"]).parse(form.result),
          note: requiredText(1000).parse(form.note),
        }).select("id").single();
        break;
      case "review":
        result = await client.from("prospect_reviews").insert({
          organization_id, prospect_id: id.parse(prospect_id),
          decision: z.enum(["OK", "HOLD", "ESTO", "EPÄSELVÄ"]).parse(form.decision),
          reason: requiredText(1000).parse(form.reason),
        }).select("id").single();
        break;
      case "opportunity":
        result = await client.from("sales_opportunities").insert({
          organization_id, prospect_id: id.parse(prospect_id), company_id: id.parse(existing?.data?.company_id),
          stage_id: id.parse(form.stage_id), title: requiredText(200).parse(form.title),
          estimated_monthly_value_cents: form.estimated_monthly_value_cents ? z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().int().min(0).max(1000000000)).parse(form.estimated_monthly_value_cents) : null,
          next_action: z.string().trim().max(500).parse(form.next_action ?? ""),
        }).select("id").single();
        break;
    }
    if (result.error || !result.data) {
      if (result.error?.code === "42501") throw new WorkspaceDenied();
      if (["23514", "23505", "23503"].includes(result.error?.code ?? "")) throw new Error("Invalid workflow state");
      throw new WorkspaceUnavailable();
    }
    const url = new URL(response.headers.get("Location") ?? request.url, request.url);
    url.pathname = "/workspace/crm/revenue";
    url.search = "";
    url.searchParams.set("saved", "true");
    url.searchParams.set("id", prospect_id ?? result.data.id);
    response.headers.set("Location", url.toString());
  }, "/workspace/crm/overview");
}
