import { type AuthorizationClient, requirePermission } from "@/lib/auth/authorization";

import { type OperationalRoute, operationalRoutes } from "./route-registry";

// UI projection only, NOT a reusable authorization grant. Callers must already have
// a freshly verified identity and active membership. Routes recheck on each request.
export async function visibleRoutes(
  client: AuthorizationClient,
  organizationId: string,
  candidates: readonly OperationalRoute[] = operationalRoutes,
) {
  const checked = await Promise.all(
    candidates.map(async (route) => {
      if (!route.permission) return route;
      try {
        await requirePermission(client, organizationId, route.permission);
        return route;
      } catch {
        return null;
      }
    }),
  );
  return checked.filter((route) => route !== null);
}
