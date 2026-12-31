import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { nextActionSnapshot } from "./next-action";

export async function loadNextActionTasks(client: SupabaseClient, org: string, user: string) {
  try {
    const result = await client.rpc("gh_next_action_snapshot", { p_org: org });
    if (result.error) return null;
    return nextActionSnapshot(result.data, org, user);
  } catch {
    return null;
  }
}
