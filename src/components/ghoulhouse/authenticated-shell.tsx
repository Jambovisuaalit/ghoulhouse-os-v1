"use client";
import type { ReactNode } from "react";

import { usePathname } from "next/navigation";

import type { ShellRoute } from "@/lib/navigation/route-registry";

import { AppShell } from "./app-shell";
export function AuthenticatedShell({
  routes,
  children,
  controls,
}: {
  routes: ShellRoute[];
  children: ReactNode;
  controls: ReactNode;
}) {
  const pathname = usePathname();
  const active =
    routes.find((route) => route.href === pathname) ??
    (pathname.startsWith("/workspace/organization/member/")
      ? routes.find((route) => route.id === "members")
      : undefined);
  return (
    <AppShell
      routes={routes}
      activeId={active?.id ?? ""}
      activeLocation={Boolean(active && active.href !== pathname)}
      controls={controls}
    >
      {children}
    </AppShell>
  );
}
