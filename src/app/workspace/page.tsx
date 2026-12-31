import { getRoleHome } from "@/lib/dashboard/role-home.server";
import { workspaceContext } from "@/lib/workspace/server";

import { RoleHomeView } from "./_components/role-home-view";
import { WorkspaceFailure } from "./context-view";

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<{ focus?: string }> }) {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) return <WorkspaceFailure />;
  const data = await getRoleHome(context);
  if (!data) return <WorkspaceFailure />;
  const focusOnly = (await searchParams).focus === "1";
  return <RoleHomeView data={data} organization={context.active.name} focusOnly={focusOnly} />;
}
