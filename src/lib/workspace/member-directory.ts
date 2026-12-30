import type { SupabaseClient } from "@supabase/supabase-js";

// Call only with memberships already scoped to the selected organization and
// after checking organization.members_read. The request client enforces RLS.
export async function activeMemberNames(
  client: SupabaseClient,
  memberships: readonly { profile_id: string; status: string }[],
): Promise<Map<string, string>> {
  const ids = [...new Set(memberships.filter((row) => row.status === "active").map((row) => row.profile_id))];
  if (!ids.length) return new Map();
  const result = await client.from("profiles").select("id,display_name").in("id", ids);
  if (result.error) throw new Error("Member names unavailable");
  const allowed = new Set(ids);
  return new Map<string, string>(
    result.data
      .filter((row) => allowed.has(row.id) && typeof row.display_name === "string")
      .map((row) => [row.id, row.display_name]),
  );
}
