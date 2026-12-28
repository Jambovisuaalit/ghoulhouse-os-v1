import type { SupabaseClient, User } from "@supabase/supabase-js";

import { authConfig } from "../supabase/config";

// Rechecked on every request, never cached across users. No service-role client is used.
// A public key can call Auth directly, so hiding sign-up UI is not sufficient.
export async function assertInviteOnly() {
  const config = authConfig();
  const response = await fetch(`${config.url}/auth/v1/settings`, {
    headers: { apikey: config.key },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Auth unavailable");
  const settings: unknown = await response.json();
  if (
    typeof settings !== "object" ||
    settings === null ||
    !("disable_signup" in settings) ||
    settings.disable_signup !== true ||
    !("external" in settings) ||
    typeof settings.external !== "object" ||
    settings.external === null ||
    !("anonymous_users" in settings.external) ||
    settings.external.anonymous_users !== false
  ) {
    throw new Error("Invite-only configuration required");
  }
}

export async function verifiedIdentity(client: SupabaseClient): Promise<User | null> {
  try {
    await assertInviteOnly();
    const { data, error } = await client.auth.getUser();
    const user = data.user;
    // invited_at is historical provisioning metadata, not an access grant.
    // Existing admin-provisioned users may have no invitation timestamp.
    // Workspace access still requires active memberships and per-action RBAC/RLS.
    if (error || !user || user.is_anonymous === true || !user.email || !user.email_confirmed_at) return null;
    return user;
  } catch {
    return null;
  }
}

export async function verifiedPasswordUser(client: SupabaseClient): Promise<User | null> {
  const user = await verifiedIdentity(client);
  if (!user) return null;
  try {
    const { data, error } = await client.auth.getClaims();
    const claims = data?.claims;
    if (
      error ||
      claims?.sub !== user.id ||
      !Array.isArray(claims.amr) ||
      !claims.amr.some((entry: { method?: string }) => entry.method === "password")
    )
      return null;
    return user;
  } catch {
    return null;
  }
}
