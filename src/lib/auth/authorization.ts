// Framework-independent core, called only with the request-scoped authenticated SSR client.
export const PERMISSIONS = [
  "organization.members_read",
  "audit.read",
  "management.read",
  "management.write",
  "sales.read",
  "sales.create",
  "sales.update",
  "accounts.read",
  "accounts.create",
  "accounts.update",
  "production.read",
  "production.create",
  "production.update",
  "finance.read",
  "finance.create",
  "finance.update",
  "hr.read",
  "hr.create",
  "hr.update",
  "technical.read",
  "technical.update",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export interface AuthorizationClient {
  auth: {
    getUser(): Promise<{
      data: { user: { id: string; is_anonymous?: boolean } | null } | null;
      error: unknown;
    }>;
  };
  rpc(
    name: "gh_has_permission",
    args: { p_org: string; p_permission: Permission },
  ): PromiseLike<{
    data: unknown;
    error: unknown;
  }>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class AuthorizationDenied extends Error {
  constructor() {
    super("Käyttöoikeus puuttuu.");
    this.name = "AuthorizationDenied";
  }
}

/** Fail closed: never trust a client-supplied user id, role, or organization membership. */
export async function requirePermission(
  client: AuthorizationClient,
  organizationId: string,
  permission: Permission,
): Promise<{ userId: string; organizationId: string }> {
  try {
    if (!UUID.test(organizationId) || !PERMISSIONS.includes(permission)) throw new AuthorizationDenied();
    const identity = await client.auth.getUser();
    const user = identity.data?.user;
    if (identity.error || !user || !UUID.test(user.id) || user.is_anonymous === true) {
      throw new AuthorizationDenied();
    }
    const result = await client.rpc("gh_has_permission", {
      p_org: organizationId,
      p_permission: permission,
    });
    if (result.error || result.data !== true) throw new AuthorizationDenied();
    return { userId: user.id, organizationId };
  } catch {
    // Do not leak authentication or database internals to the caller.
    throw new AuthorizationDenied();
  }
}
