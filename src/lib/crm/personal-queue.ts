import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import { helsinkiDay } from "@/lib/dashboard/role-home";
import { WorkspaceDenied } from "@/lib/workspace/context";

import { registryPage } from "./company-registry";

const timestamp = z.string().refine((value) => Number.isFinite(Date.parse(value)));
export const queueRow = z.object({
  id: z.uuid(),
  organization_id: z.uuid(),
  name: z.string(),
  business_id: z.string(),
  assigned_to: z.uuid(),
  status: z.literal("OK"),
  icp_score: z.union([z.literal(60), z.literal(80), z.literal(100)]),
  next_action: z.string(),
  prospect_id: z.uuid(),
  task_title: z.string().nullable(),
  next_due_at: timestamp.nullable(),
  priority_rank: z.number().int().min(0).max(4),
  queue_priority: z.number().int().min(1).max(3).nullable(),
});
const targetRow = z.object({
  organization_id: z.uuid(),
  assigned_to: z.uuid(),
  metric_code: z.string(),
  target_value: z
    .union([z.number(), z.string().regex(/^\d+(?:\.0+)?$/)])
    .transform(Number)
    .pipe(z.number().int().positive().refine(Number.isSafeInteger)),
  period_start: z.iso.date(),
  period_end: z.iso.date(),
});
function exactCount(result: { error: unknown; count: number | null }) {
  return !result.error && result.count !== null && Number.isSafeInteger(result.count) && result.count >= 0
    ? result.count
    : null;
}

// Never accepts a URL-selected seller. Database view ALSO binds assigned_to=auth.uid().
export async function loadPersonalQueue(
  client: SupabaseClient,
  org: string,
  userId: string,
  page: number,
  now = new Date(),
) {
  const identity = await requirePermission(client, org, "sales.read");
  if (identity.userId !== userId) throw new WorkspaceDenied();
  const day = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Helsinki",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const bounds = helsinkiDay(now);
  const [count, targets, contacts] = await Promise.all([
    client
      .from("crm_personal_sales_queue")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", org)
      .eq("assigned_to", userId),
    client
      .from("sales_targets")
      .select("organization_id,assigned_to,metric_code,target_value,period_start,period_end", { count: "exact" })
      .eq("organization_id", org)
      .eq("assigned_to", userId)
      .in("metric_code", ["verified_company_queue", "daily_contacted_companies"])
      .lte("period_start", day)
      .gte("period_end", day)
      .order("period_start")
      .order("id")
      .limit(100),
    client
      .from("crm_contact_history")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", org)
      .eq("actor_id", userId)
      .in("kind", ["contact", "followup"])
      .gte("occurred_at", bounds.start)
      .lt("occurred_at", now.toISOString()),
  ]);
  const countValue = exactCount(count);
  if (countValue === null) throw new Error("Queue unavailable");
  const paging = registryPage(page, countValue);
  const result = await client
    .from("crm_personal_sales_queue")
    .select(
      "id,organization_id,name,business_id,assigned_to,status,icp_score,next_action,prospect_id,task_title,next_due_at,priority_rank,queue_priority",
      { count: "exact" },
    )
    .eq("organization_id", org)
    .eq("assigned_to", userId)
    .order("priority_rank")
    .order("queue_priority", { nullsFirst: false })
    .order("next_due_at", { nullsFirst: false })
    .order("name")
    .order("id")
    .range(paging.from, paging.to);
  if (exactCount(result) !== countValue) throw new Error("Queue changed or unavailable; reload");
  const rows = z.array(queueRow).parse(result.data);
  if (
    rows.length !== Math.min(50, Math.max(0, countValue - paging.from)) ||
    new Set(rows.map((row) => row.id)).size !== rows.length ||
    rows.some((row) => row.assigned_to !== userId || row.organization_id !== org)
  )
    throw new Error("Queue scope or pagination mismatch");
  const parsed = z.array(targetRow).safeParse(targets.data);
  const targetsValid =
    !targets.error &&
    parsed.success &&
    exactCount(targets) === parsed.data.length &&
    parsed.data.every(
      (row) =>
        row.organization_id === org && row.assigned_to === userId && row.period_start <= day && row.period_end >= day,
    );
  const target = (code: string) => {
    if (!targetsValid || !parsed.success) return null;
    const matching = parsed.data.filter((t) => t.metric_code === code);
    return matching.length === 1 ? matching[0].target_value : null;
  };
  return {
    rows,
    count: countValue,
    ...paging,
    queueTarget: target("verified_company_queue"),
    dailyTarget: target("daily_contacted_companies"),
    todayContacts: exactCount(contacts),
    readAt: new Date().toISOString(),
    day: bounds,
  };
}
