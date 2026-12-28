import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";

import { WorkspaceUnavailable } from "./context";

const memberSchema = z.object({
  organization_id: z.uuid(),
  profile_id: z.uuid(),
  status: z.enum(["active", "suspended"]),
  created_at: z.string().min(1),
});
export async function readMembers(client: SupabaseClient, organizationId: string) {
  // Never rely on hidden links or layout. The RPC is executed with caller's SSR token.
  await requirePermission(client, organizationId, "organization.members_read");
  const result = await client
    .from("memberships")
    .select("organization_id,profile_id,status,created_at")
    .eq("organization_id", organizationId)
    .order("profile_id")
    .limit(101);
  if (result.error) throw new WorkspaceUnavailable();
  const parsed = z.array(memberSchema).safeParse(result.data);
  if (!parsed.success || parsed.data.some((row) => row.organization_id !== organizationId))
    throw new WorkspaceUnavailable();
  return { members: parsed.data.slice(0, 100), truncated: parsed.data.length > 100 };
}
