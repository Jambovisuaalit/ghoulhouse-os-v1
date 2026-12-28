import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { helsinkiDay } from "@/lib/dashboard/role-home";

import { registryPage } from "./company-registry";

export const queueRow = z.object({
  id: z.uuid(),
  name: z.string(),
  business_id: z.string(),
  assigned_to: z.uuid(),
  status: z.literal("OK"),
  icp_score: z.number(),
  next_action: z.string(),
  prospect_id: z.uuid(),
  task_title: z.string().nullable(),
  next_due_at: z.string().nullable(),
  priority_rank: z.number().int().min(0).max(4),
  queue_priority: z.number().int().min(1).max(3).nullable(),
});
const targetRow = z.object({ metric_code: z.string(), target_value: z.coerce.number() });
export async function loadPersonalQueue(client: SupabaseClient, org: string, userId: string, page: number) {
  const day = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Helsinki",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const bounds = helsinkiDay(new Date());
  const [count, targets, contacts] = await Promise.all([
    client
      .from("crm_personal_sales_queue")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", org)
      .eq("assigned_to", userId),
    client
      .from("sales_targets")
      .select("metric_code,target_value")
      .eq("organization_id", org)
      .eq("assigned_to", userId)
      .in("metric_code", ["verified_company_queue", "daily_contacted_companies"])
      .lte("period_start", day)
      .gte("period_end", day),
    client
      .from("crm_contact_history")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", org)
      .eq("actor_id", userId)
      .in("kind", ["contact", "followup"])
      .gte("occurred_at", bounds.start)
      .lt("occurred_at", bounds.end),
  ]);
  if (count.error || count.count === null) throw new Error("Queue unavailable");
  const paging = registryPage(page, count.count);
  const result = await client
    .from("crm_personal_sales_queue")
    .select(
      "id,name,business_id,assigned_to,status,icp_score,next_action,prospect_id,task_title,next_due_at,priority_rank,queue_priority",
    )
    .eq("organization_id", org)
    .eq("assigned_to", userId)
    .order("priority_rank")
    .order("queue_priority", { nullsFirst: false })
    .order("next_due_at", { nullsFirst: false })
    .order("name")
    .order("id")
    .range(paging.from, paging.to);
  if (result.error) throw new Error("Queue unavailable");
  const rows = z.array(queueRow).parse(result.data);
  if (rows.some((row) => row.assigned_to !== userId)) throw new Error("Queue subject mismatch");
  const parsed = z.array(targetRow).safeParse(targets.data);
  const target = (code: string) => {
    if (targets.error || !parsed.success) return null;
    const rows = parsed.data.filter((t) => t.metric_code === code);
    return rows.length === 1 ? rows[0].target_value : null;
  };
  return {
    rows,
    count: count.count,
    ...paging,
    queueTarget: target("verified_company_queue"),
    dailyTarget: target("daily_contacted_companies"),
    todayContacts: contacts.error ? null : contacts.count,
  };
}
