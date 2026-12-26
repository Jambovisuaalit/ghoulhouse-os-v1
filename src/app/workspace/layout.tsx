import type { ReactNode } from "react";

import Link from "next/link";

import { type Permission, requirePermission } from "@/lib/auth/authorization.server";
import { workspaceContext } from "@/lib/workspace/server";

import { WorkspaceFailure } from "./context-view";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const context = await workspaceContext(false).catch(() => null);
  if (!context) return <WorkspaceFailure />;
  const modules: { title: string; href: string; permission: Permission }[] = [
    { title: "CRM", href: "/workspace/crm/overview", permission: "sales.read" },
    { title: "Myynnin työtila", href: "/workspace/sales/overview", permission: "sales.read" },
    { title: "Myyntiprosessi", href: "/workspace/crm/revenue", permission: "sales.read" },
    { title: "Kaupallinen järjestelmä", href: "/workspace/commercial/catalog", permission: "sales.read" },
    { title: "Oma myyntijono", href: "/workspace/crm/queue", permission: "sales.read" },
    { title: "Asiakkuudet", href: "/workspace/accounts/overview", permission: "accounts.read" },
    { title: "Projektit", href: "/workspace/projects/overview", permission: "production.read" },
    { title: "Tuotanto", href: "/workspace/production/overview", permission: "production.read" },
    { title: "Talous", href: "/workspace/finance/overview", permission: "finance.read" },
    { title: "Henkilöstö", href: "/workspace/hr/overview", permission: "hr.read" },
    { title: "Johdon raportit", href: "/workspace/reports/ceo", permission: "management.read" },
    { title: "Järjestelmänhallinta", href: "/workspace/admin/health", permission: "technical.read" },
  ];
  const organization = context.active;
  const allowed = organization
    ? await Promise.all(
        modules.map(async (module) => ({
          ...module,
          allowed: await requirePermission(context.client, organization.id, module.permission).then(
            () => true,
            () => false,
          ),
        })),
      )
    : [];
  return (
    <div className="bg-background text-foreground min-h-dvh md:grid md:h-dvh md:grid-cols-[224px_minmax(0,1fr)] lg:grid-cols-[256px_minmax(0,1fr)] md:grid-rows-[64px_minmax(0,1fr)]">
      <a href="#workspace-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-3">
        Siirry sisältöön
      </a>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 md:col-start-2">
        <Link href="/workspace" className="font-semibold">
          GhoulHouse OS · Työtila
        </Link>
        <Link href="/auth/select-organization" className="inline-flex min-h-11 items-center underline">
          {context.active?.name ?? "Valitse organisaatio"}
        </Link>
      </header>
      <aside className="border-b p-3 md:row-start-1 md:row-span-2 md:col-start-1 md:overflow-y-auto md:border-r">
        <nav aria-label="Käyttäjävalikko" className="flex flex-wrap gap-2 md:flex-col md:gap-1">
          <Link className="inline-flex min-h-11 items-center underline" href="/workspace">
            Työtila
          </Link>
          <Link className="inline-flex min-h-11 items-center underline" href="/workspace/profile">
            Oma profiili
          </Link>
          <Link className="inline-flex min-h-11 items-center underline" href="/workspace/settings">
            Asetukset
          </Link>
          {allowed
            .filter((module) => module.allowed)
            .map((module) => (
              <Link
                key={module.href}
                href={module.href}
                className="inline-flex min-h-11 items-center rounded-md px-2 hover:bg-muted"
              >
                {module.title}
              </Link>
            ))}
          <form action="/auth/logout" method="post">
            <button className="min-h-11 rounded-md border px-3" type="submit">
              Kirjaudu ulos
            </button>
          </form>
        </nav>
      </aside>
      <main
        id="workspace-content"
        tabIndex={-1}
        className="min-w-0 space-y-6 p-4 sm:p-8 md:col-start-2 md:row-start-2 md:overflow-y-auto"
      >
        {children}
      </main>
    </div>
  );
}
