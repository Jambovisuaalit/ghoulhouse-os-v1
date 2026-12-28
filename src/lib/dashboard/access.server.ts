import "server-only";
import { requirePermission } from "@/lib/auth/authorization.server";
import { workspaceContext } from "@/lib/workspace/server";

import { dashboards } from "./registry";

export async function allowedDashboards() {
  const context = await workspaceContext();
  if (!context.active) return [];
  const orgId = context.active.id;
  const results = await Promise.all(
    dashboards.map(async (dashboard) => {
      try {
        await requirePermission(context.client, orgId, dashboard.permission);
        return dashboard;
      } catch {
        return null;
      }
    }),
  );
  return results.filter((dashboard) => dashboard !== null);
}
