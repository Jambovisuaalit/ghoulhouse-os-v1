import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { verifiedPasswordUser } from "@/lib/auth/session";

export const ACTIVE_ORGANIZATION = "gh-os-active-organization";
export const organizationIdSchema = z.uuid();
export const profileNameSchema = z.string().trim().min(1).max(120);
const organizationSchema = z.object({ id: z.uuid(), name: z.string().min(1).max(200), active: z.literal(true) });
const membershipSchema = z.object({
  organization_id: z.uuid(),
  profile_id: z.uuid(),
  status: z.literal("active"),
  organizations: organizationSchema,
});
export type WorkspaceOrganization = z.infer<typeof organizationSchema>;

export class WorkspaceDenied extends Error {
  constructor() {
    super("Työtilan käyttöoikeutta ei voitu varmentaa.");
    this.name = "WorkspaceDenied";
  }
}
export class WorkspaceConflict extends Error {
  constructor() {
    super("Tietue on muuttunut. Päivitä näkymä ennen uutta tallennusta.");
    this.name = "WorkspaceConflict";
  }
}
export class WorkspaceUnavailable extends Error {
  constructor() {
    super("Työtilan tietoja ei voitu ladata. Yritä uudelleen.");
    this.name = "WorkspaceUnavailable";
  }
}

// Only this verified subject's active memberships, not the management-visible roster.
// RLS remains the final boundary. No service-role client or mutable user metadata.
export async function loadWorkspace(client: SupabaseClient, selected: string | undefined) {
  const user = await verifiedPasswordUser(client);
  if (!user) throw new WorkspaceDenied();
  try {
    const organizations: WorkspaceOrganization[] = [];
    let finished = false;
    for (let offset = 0; offset < 1000; offset += 100) {
      const result = await client
        .from("memberships")
        .select("organization_id,profile_id,status,organizations!inner(id,name,active)")
        .eq("profile_id", user.id)
        .eq("status", "active")
        .eq("organizations.active", true)
        .order("organization_id")
        .range(offset, offset + 99);
      if (result.error) throw new WorkspaceUnavailable();
      const rows = z.array(membershipSchema).parse(result.data);
      for (const row of rows) {
        if (row.profile_id !== user.id || row.organization_id !== row.organizations.id)
          throw new WorkspaceUnavailable();
        organizations.push(row.organizations);
      }
      if (rows.length < 100) {
        finished = true;
        break;
      }
    }
    // Do not show a silently incomplete selector. Handle unusual large memberships explicitly later.
    if (!finished) throw new WorkspaceUnavailable();
    const unique = [...new Map(organizations.map((org) => [org.id, org])).values()];
    const active = unique.find((org) => org.id === selected) ?? null;
    return { userId: user.id, organizations: unique, active };
  } catch {
    throw new WorkspaceUnavailable();
  }
}

export async function ownProfile(client: SupabaseClient, userId: string) {
  try {
    const result = await client.from("profiles").select("id,display_name").eq("id", userId).maybeSingle();
    if (result.error) throw new WorkspaceUnavailable();
    if (result.data === null) return null;
    const profile = z.object({ id: z.uuid(), display_name: z.string().min(1).max(120) }).parse(result.data);
    if (profile.id !== userId) throw new WorkspaceDenied();
    return profile;
  } catch {
    throw new WorkspaceUnavailable();
  }
}
