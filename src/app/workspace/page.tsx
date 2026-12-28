import { getRoleHome } from "@/lib/dashboard/role-home.server";
import { workspaceContext } from "@/lib/workspace/server";

import { RoleHomeView } from "./_components/role-home-view";
import { WorkspaceFailure } from "./context-view";

export default async function WorkspacePage() {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) return <WorkspaceFailure />;
  const data = await getRoleHome(context);
  if (!data) return <WorkspaceFailure />;
  return <RoleHomeView data={data} organization={context.active.name} />;
}
