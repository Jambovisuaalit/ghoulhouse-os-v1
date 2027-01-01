import type { SupabaseClient } from "@supabase/supabase-js";

/** "outcome" requires a recorded outcome and evidence before a task may be marked done. */
export type TaskCompletionMode = "outcome" | "basic";

export const completionColumns = "completion_outcome,completion_evidence";

// The completion columns arrive through supabase/candidates/gh_os_work_task_completion_v1.sql.
// The gate switches on by itself once production has them; until then completion keeps the basic path.
export async function taskCompletionMode(client: SupabaseClient, org: string): Promise<TaskCompletionMode | null> {
  const result = await client.from("work_tasks").select(`id,${completionColumns}`).eq("organization_id", org).limit(1);
  if (!result.error) return "outcome";
  const code = (result.error as { code?: string }).code;
  return code === "42703" || code === "PGRST204" ? "basic" : null;
}
