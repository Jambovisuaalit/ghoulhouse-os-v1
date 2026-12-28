import type { ReactNode } from "react";

import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { type Permission, requirePermission } from "@/lib/auth/authorization.server";
import { isFocusedOperations } from "@/lib/dashboard/role-home";
import { ownProfile } from "@/lib/workspace/context";
import { navigationPermissions, permittedMenuGroups } from "@/lib/workspace/navigation";
import { ownTasks } from "@/lib/workspace/sales-data";
import { workspaceContext } from "@/lib/workspace/server";

import { WorkspaceFailure } from "./context-view";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const context = await workspaceContext(false).catch(() => null);
  if (!context?.active) return <WorkspaceFailure />;
  const org = context.active.id;
  const requested = navigationPermissions;
  const checked = await Promise.all(
    requested.map(
      async (permission) =>
        await requirePermission(context.client, org, permission).then(
          () => permission,
          () => null,
        ),
    ),
  );
  const permissions = checked.filter((p): p is Permission => p !== null);
  const profile = await ownProfile(context.client, context.userId).catch(() => null);
  const tasks = permissions.includes("sales.read")
    ? await ownTasks(context.client, org, context.userId).catch(() => null)
    : null;
  return (
    <WorkspaceShell
      groups={permittedMenuGroups(permissions)}
      organizations={context.organizations}
      activeOrganization={org}
      notifications={
        tasks
          ?.filter((t) => t.status === "open")
          .slice(0, 8)
          .map((t) => ({ id: t.id, title: t.title, href: `/workspace/crm/revenue?id=${t.prospect_id}` })) ?? null
      }
      displayName={profile?.display_name ?? "Oma profiili"}
      personalOperations={isFocusedOperations(permissions)}
      canSearch={permissions.includes("sales.read")}
      canCreate={permissions.includes("sales.read") && permissions.includes("sales.create")}
    >
      {children}
    </WorkspaceShell>
  );
}
