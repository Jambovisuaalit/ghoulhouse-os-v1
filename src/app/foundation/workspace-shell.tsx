"use client";
import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";

import { AppShell } from "@/components/ghoulhouse/app-shell";
import { previewRoutes } from "@/lib/navigation/route-registry";

function subscribe(callback: () => void) {
  window.addEventListener("hashchange", callback);
  window.addEventListener("popstate", callback);
  return () => {
    window.removeEventListener("hashchange", callback);
    window.removeEventListener("popstate", callback);
  };
}
export function WorkspaceShell({ children, contextPanel }: { children: ReactNode; contextPanel?: ReactNode }) {
  const id = useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1) || "module-0",
    () => "module-0",
  );
  return (
    <AppShell routes={previewRoutes} activeId={id} brandHref="/foundation" contextPanel={contextPanel}>
      {children}
    </AppShell>
  );
}
