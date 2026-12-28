import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const stage = z.object({ stage_id: z.uuid() });
const event = z.object({
  id: z.uuid(),
  organization_id: z.uuid(),
  record_id: z.uuid(),
  occurred_at: z.string().refine((value) => Number.isFinite(Date.parse(value))),
  operation: z.enum(["INSERT", "UPDATE"]),
  old_state: z.record(z.string(), z.unknown()).nullable(),
  new_state: z.record(z.string(), z.unknown()),
});
export async function loadPipelineHistory(client: SupabaseClient, org: string, ids: string[]) {
  if (!ids.length) return { rows: [], truncated: false };
  if (ids.length > 200) throw new Error("History scope too large");
  const result = await client
    .from("company_events")
    .select("id,organization_id,record_id,occurred_at,operation,old_state,new_state", { count: "exact" })
    .eq("organization_id", org)
    .eq("resource", "sales_opportunities")
    .in("record_id", ids)
    .order("occurred_at", { ascending: false })
    .order("id")
    .limit(1000);
  const parsed = z.array(event).safeParse(result.data);
  if (
    result.error ||
    !parsed.success ||
    result.count === null ||
    !Number.isSafeInteger(result.count) ||
    result.count < 0 ||
    parsed.data.length !== Math.min(result.count, 1000) ||
    parsed.data.some((row) => row.organization_id !== org || !ids.includes(row.record_id))
  ) {
    throw new Error("Stage history unavailable");
  }
  const rows = parsed.data.flatMap((row) => {
    const before = stage.safeParse(row.old_state);
    const after = stage.safeParse(row.new_state);
    if (!after.success || (row.operation === "UPDATE" && !before.success)) throw new Error("Invalid history stage");
    if (row.operation === "UPDATE" && before.success && before.data.stage_id === after.data.stage_id) return [];
    return [
      {
        id: row.id,
        opportunityId: row.record_id,
        occurredAt: row.occurred_at,
        before: before.success ? before.data.stage_id : null,
        after: after.data.stage_id,
      },
    ];
  });
  return { rows, truncated: result.count > 1000 };
}
