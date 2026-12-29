import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";

import { parseResearchBatch, uniqueResearchBatches } from "./research";

const researchRow = z.object({
  id: z.guid(),
  organization_id: z.guid(),
  assigned_to: z.guid(),
  description: z.string().nullable(),
  status: z.enum(["open", "in_progress", "done"]),
});

// User identity comes from the verified request, never from URL/form parameters.
// Only assigned work-task research batches; no CRM contact or sales data reads.
export async function loadResearchBatches(client: SupabaseClient, org: string) {
  const { userId } = await requirePermission(client, org, "management.read");
  const result = await client
    .from("work_tasks")
    .select("id,organization_id,assigned_to,description,status")
    .eq("organization_id", org)
    .eq("assigned_to", userId)
    .in("status", ["open", "in_progress", "done"])
    .like("description", "GH_CALL50%")
    .order("created_at", { ascending: false })
    .order("id")
    .limit(100);
  if (result.error) throw new Error("Research data unavailable");
  const rows = z.array(researchRow).parse(result.data);
  if (rows.some((row) => row.organization_id !== org || row.assigned_to !== userId))
    throw new Error("Research scope mismatch");

  return uniqueResearchBatches(
    rows.flatMap((row) => {
      const parsed = parseResearchBatch(row.description);
      return parsed ? [{ ...parsed, status: row.status }] : [];
    }),
  ).sort((a, b) => b.day.localeCompare(a.day) || a.batch - b.batch);
}
