import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { contractStatuses } from "../commercial/contract-lifecycle";
import { opportunityRow, stageRow, taskRow } from "../workspace/sales-data";

const LIMIT = 50;
const date = z.string();
const offerRow = z.object({
  id: z.uuid(),
  title: z.string(),
  version: z.number().int(),
  total_cents: z.number(),
  created_at: date,
});
const approvalRow = z.object({ offer_id: z.uuid(), approved_at: date });
const draftRow = z.object({
  id: z.uuid(),
  offer_id: z.uuid(),
  created_at: date,
  status: z.enum(contractStatuses),
  changed_at: date,
});
const opportunityDetails = opportunityRow.extend({ created_at: date, updated_at: date });
const historyRow = z.object({
  id: z.uuid(),
  record_id: z.uuid(),
  operation: z.string(),
  occurred_at: date,
  old_state: z.record(z.string(), z.unknown()).nullable(),
  new_state: z.record(z.string(), z.unknown()),
});

function section<T>(schema: z.ZodType<T>, result: { data: unknown; error: unknown; count?: number | null }) {
  const rows = z.array(schema).safeParse(result.data);
  if (result.error || !rows.success || typeof result.count !== "number") return null;
  return { rows: rows.data, count: result.count };
}

// The caller has verified the company's tenant and sales.read. Each source is
// independently validated; inaccessible data is not mistaken for an empty list.
export async function loadCompanyWork(client: SupabaseClient, organization: string, company: string) {
  const [offerResult, contractResult, prospectResult, opportunityResult, auditResult] = await Promise.all([
    client
      .from("commercial_offers")
      .select("id,title,version,total_cents,created_at", { count: "exact" })
      .eq("organization_id", organization)
      .eq("company_id", company)
      .order("created_at", { ascending: false })
      .order("id")
      .limit(LIMIT),
    client
      .from("commercial_contract_status")
      .select("id,offer_id,created_at,status,changed_at", { count: "exact" })
      .eq("organization_id", organization)
      .eq("company_id", company)
      .order("created_at", { ascending: false })
      .order("id")
      .limit(LIMIT),
    client.from("prospects").select("id").eq("organization_id", organization).eq("company_id", company).maybeSingle(),
    client
      .from("sales_opportunities")
      .select(
        "id,company_id,prospect_id,title,stage_id,estimated_monthly_value_cents,assigned_to,next_action,created_at,updated_at",
        { count: "exact" },
      )
      .eq("organization_id", organization)
      .eq("company_id", company)
      .order("updated_at", { ascending: false })
      .order("id")
      .limit(LIMIT),
    client
      .from("company_events")
      .select("id,record_id,operation,occurred_at,old_state,new_state", { count: "exact" })
      .eq("organization_id", organization)
      .eq("company_id", company)
      .eq("resource", "sales_opportunities")
      .order("occurred_at", { ascending: false })
      .order("id")
      .limit(LIMIT),
  ]);
  const offers = section(offerRow, offerResult);
  const contracts = section(draftRow, contractResult);
  const opportunities = section(opportunityDetails, opportunityResult);
  const events = section(historyRow, auditResult);
  const prospectParsed = z.object({ id: z.uuid() }).nullable().safeParse(prospectResult.data);
  const prospectAvailable = !prospectResult.error && prospectParsed.success;
  const prospectId = prospectAvailable && prospectParsed.success ? prospectParsed.data?.id : null;
  const offerIds = offers?.rows.map((row) => row.id) ?? [];
  const stageIds = [
    ...new Set([
      ...(opportunities?.rows.map((row) => row.stage_id) ?? []),
      ...(events?.rows
        .flatMap((row) => [row.old_state?.stage_id, row.new_state.stage_id])
        .filter((id): id is string => typeof id === "string" && z.uuid().safeParse(id).success) ?? []),
    ]),
  ];
  const [approvalsResult, stagesResult, tasksResult] = await Promise.all([
    offerIds.length
      ? client
          .from("commercial_offer_approvals")
          .select("offer_id,approved_at")
          .eq("organization_id", organization)
          .in("offer_id", offerIds)
      : null,
    stageIds.length
      ? client
          .from("sales_pipeline_stages")
          .select("id,label,position,outcome")
          .eq("organization_id", organization)
          .in("id", stageIds)
      : null,
    prospectId
      ? client
          .from("sales_tasks")
          .select("id,prospect_id,title,status,due_at,assigned_to", { count: "exact" })
          .eq("organization_id", organization)
          .eq("prospect_id", prospectId)
          .order("due_at", { nullsFirst: false })
          .order("id")
          .limit(LIMIT)
      : null,
  ]);
  const approvalsParsed = z.array(approvalRow).safeParse(approvalsResult?.data ?? []);
  const approvalsAvailable = !approvalsResult?.error && approvalsParsed.success;
  const approvals =
    approvalsAvailable && approvalsParsed.success
      ? new Map(approvalsParsed.data.map((row) => [row.offer_id, row.approved_at]))
      : null;
  const stagesParsed = z.array(stageRow).safeParse(stagesResult?.data ?? []);
  const stages =
    !stagesResult?.error && stagesParsed.success
      ? new Map(stagesParsed.data.map((row) => [row.id, row]))
      : new Map<string, z.infer<typeof stageRow>>();
  const tasks = prospectAvailable ? (tasksResult ? section(taskRow, tasksResult) : { rows: [], count: 0 }) : null;
  return { offers, contracts, opportunities, events, approvals, stages, tasks, prospectId, limit: LIMIT };
}
