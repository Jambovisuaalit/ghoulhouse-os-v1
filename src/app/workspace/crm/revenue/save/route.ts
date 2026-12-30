import type { NextRequest } from "next/server";

import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization.server";
import { updateOpportunity } from "@/lib/crm/opportunity-transition";
import { helsinkiDay } from "@/lib/dashboard/role-home";
import { WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";
import { taskId } from "@/lib/workspace/sales-data";

const id = z.string().uuid();

import { checksSchema, nextAction, requiredText, sourceUrl, taskInput } from "@/lib/crm/workflow";

const actionSchema = z.enum([
  "prospect",
  "research",
  "verification",
  "review",
  "opportunity",
  "opportunity-update",
  "task",
  "task-update",
  "checks",
]);
const source = sourceUrl;

export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, client, form, response) => {
      if (!context.active) throw new WorkspaceDenied();
      const organization_id = context.active.id;
      const action = actionSchema.parse(form.action);
      const returnToKanban = action === "opportunity-update" && form.return_to === "kanban";
      const returnToTasks = action === "task-update" && form.return_to === "tasks";
      for (const permission of [
        "sales.read",
        ["review", "checks"].includes(action)
          ? "management.write"
          : action.endsWith("-update")
            ? "sales.update"
            : "sales.create",
      ] as const) {
        await requirePermission(client, organization_id, permission).catch(() => {
          throw new WorkspaceDenied();
        });
      }
      const prospect_id = action === "prospect" ? null : id.parse(form.prospect_id);
      const existing = prospect_id
        ? await client
            .from("prospects")
            .select("id,company_id")
            .eq("organization_id", organization_id)
            .eq("id", prospect_id)
            .maybeSingle()
        : null;
      if (prospect_id && (!existing?.data || existing.error)) throw new WorkspaceDenied();
      let result: { data: { id: string } | null; error: { code?: string } | null };
      switch (action) {
        case "prospect": {
          const company_id = id.parse(form.company_id);
          const next_action = z.string().trim().max(500).parse(form.next_action ?? "");
          const findLinked = () =>
            client
              .from("prospects")
              .select("id")
              .eq("organization_id", organization_id)
              .eq("company_id", company_id)
              .maybeSingle();
          const linked = await findLinked();
          if (linked.error) throw new WorkspaceUnavailable();
          if (linked.data) {
            result = linked;
            break;
          }
          result = await client
            .from("prospects")
            .insert({ organization_id, company_id, next_action })
            .select("id")
            .single();
          // A concurrent request may have already created the unique company prospect.
          // Reuse it without changing its history, ownership, or next action.
          if (result.error?.code === "23505") {
            const concurrent = await findLinked();
            if (!concurrent.error && concurrent.data) result = concurrent;
          }
          break;
        }
        case "research":
          result = await client
            .from("prospect_research")
            .insert({
              organization_id,
              prospect_id: id.parse(prospect_id),
              source_url: source.parse(form.source_url),
              finding: requiredText(2000).parse(form.finding),
            })
            .select("id")
            .single();
          break;
        case "verification":
          result = await client
            .from("prospect_verifications")
            .insert({
              organization_id,
              prospect_id: id.parse(prospect_id),
              research_id: id.parse(form.research_id),
              criterion: z
                .enum(["industry", "region", "employee_count", "project_value", "decision_maker"])
                .parse(form.criterion),
              result: z.enum(["confirmed", "rejected", "unknown"]).parse(form.result),
              note: requiredText(1000).parse(form.note),
            })
            .select("id")
            .single();
          break;
        case "review":
          result = await client
            .from("prospect_reviews")
            .insert({
              organization_id,
              prospect_id: id.parse(prospect_id),
              decision: z.enum(["OK", "HOLD", "ESTO", "EPÄSELVÄ"]).parse(form.decision),
              reason: requiredText(1000).parse(form.reason),
            })
            .select("id")
            .single();
          break;
        case "opportunity":
          result = await client
            .from("sales_opportunities")
            .insert({
              organization_id,
              prospect_id: id.parse(prospect_id),
              company_id: id.parse(existing?.data?.company_id),
              stage_id: id.parse(form.stage_id),
              title: requiredText(200).parse(form.title),
              estimated_monthly_value_cents: form.estimated_monthly_value_cents
                ? z
                    .string()
                    .regex(/^\d{1,10}$/)
                    .transform(Number)
                    .pipe(z.number().int().min(0).max(1000000000))
                    .parse(form.estimated_monthly_value_cents)
                : null,
              next_action: nextAction.parse(form.next_action),
            })
            .select("id")
            .single();
          break;
        case "checks":
          result = await client
            .from("crm_companies")
            .update(checksSchema.parse(form))
            .eq("organization_id", organization_id)
            .eq("id", id.parse(existing?.data?.company_id))
            .select("id")
            .single();
          break;
        case "opportunity-update":
          result = await updateOpportunity(client, organization_id, context.userId, form);
          break;
        case "task":
          result = await client
            .from("sales_tasks")
            .insert({
              organization_id,
              prospect_id: id.parse(prospect_id),
              ...taskInput.parse({
                title: form.title,
                opportunity_id: form.opportunity_id,
                due_at: form.due_date
                  ? new Date(
                      Date.parse(helsinkiDay(new Date(`${z.iso.date().parse(form.due_date)}T12:00:00Z`)).end) - 1,
                    ).toISOString()
                  : (form.due_at ?? ""),
              }),
            })
            .select("id")
            .single();
          break;
        case "task-update":
          result = await client
            .from("sales_tasks")
            .update({ status: z.enum(["open", "done", "cancelled"]).parse(form.status) })
            .eq("organization_id", organization_id)
            .eq("prospect_id", id.parse(prospect_id))
            .eq("assigned_to", context.userId)
            .eq("id", taskId.parse(form.task_id))
            .select("id")
            .single();
          break;
      }
      if (result.error || !result.data) {
        if (result.error?.code === "42501") throw new WorkspaceDenied();
        if (["23514", "23505", "23503"].includes(result.error?.code ?? "")) throw new Error("Invalid workflow state");
        throw new WorkspaceUnavailable();
      }
      const url = new URL(response.headers.get("Location") ?? request.url, request.url);
      url.pathname = returnToTasks
        ? "/workspace/tasks"
        : returnToKanban
          ? "/workspace/sales/kanban"
          : "/workspace/crm/revenue";
      url.search = "";
      if (returnToTasks) {
        if (form.status === "open") url.searchParams.set("state", "open");
        response.headers.set("Location", url.toString());
        return;
      }
      url.searchParams.set("saved", "true");
      if (returnToKanban) {
        url.searchParams.set("moved", id.parse(form.opportunity_id));
        url.hash = `opportunity-${id.parse(form.opportunity_id)}`;
      } else url.searchParams.set("id", prospect_id ?? result.data.id);
      response.headers.set("Location", url.toString());
    },
    "/workspace/crm/overview",
  );
}
