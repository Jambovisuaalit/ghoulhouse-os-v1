import type { ReactNode } from "react";

import { AuthenticatedShell } from "@/components/ghoulhouse/authenticated-shell";
import { WorkspaceControls } from "@/components/ghoulhouse/workspace-controls";
import { visibleRoutes } from "@/lib/navigation/server";
import { ownProfile } from "@/lib/workspace/context";
import { workspaceContext } from "@/lib/workspace/server";

import { WorkspaceFailure } from "./context-view";
import "@/components/ghoulhouse/tokens.css";
import "@/components/ghoulhouse/app-shell.css";

export const dynamic = "force-dynamic";
export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const state = await (async () => {
    try {
      const context = await workspaceContext();
      if (!context.active) return null;
      const [profile, routes] = await Promise.all([
        ownProfile(context.client, context.userId),
        visibleRoutes(context.client, context.active.id),
      ]);
      return { context, profile, routes };
    } catch {
      return null;
    }
  })();
  if (!state?.context.active)
    return (
      <main className="p-6">
        <WorkspaceFailure />
      </main>
    );
  return (
    <AuthenticatedShell
      routes={state.routes}
      controls={
        <WorkspaceControls
          organizations={state.context.organizations}
          activeId={state.context.active.id}
          displayName={state.profile?.display_name ?? "Profiili puuttuu"}
        />
      }
    >
      {children}
    </AuthenticatedShell>
  );
}
