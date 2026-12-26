// biome-ignore lint/correctness/noUndeclaredDependencies: Next.js provides the server-only marker.
import "server-only";
import { type AuthorizationClient, requirePermission } from "../auth/authorization.server";
import { operationalRoutes } from "./route-registry";

export async function visibleRoutes(client: AuthorizationClient, organizationId: string) {
  const checked = await Promise.all(operationalRoutes.map(async (route) => {
    try {
      await requirePermission(client, organizationId, route.permission);
      return route;
    } catch {
      return null;
    }
  }));
  return checked.filter((route) => route !== null);
}
