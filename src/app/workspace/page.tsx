import { z } from "zod";

import { getRoleHome } from "@/lib/dashboard/role-home.server";
import { workspaceContext } from "@/lib/workspace/server";

import { RoleHomeView } from "./_components/role-home-view";
import { WorkspaceFailure } from "./context-view";

const completionId = z.uuid();

export default async function WorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ focus?: string; valmis?: string }>;
}) {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) return <WorkspaceFailure />;
  const data = await getRoleHome(context);
  if (!data) return <WorkspaceFailure />;
  const params = await searchParams;
  const focusOnly = params.focus === "1";
  const parsed = completionId.safeParse(params.valmis);
  return (
    <RoleHomeView
      data={data}
      organization={context.active.name}
      focusOnly={focusOnly}
      justCompletedId={parsed.success ? parsed.data : null}
    />
  );
}
