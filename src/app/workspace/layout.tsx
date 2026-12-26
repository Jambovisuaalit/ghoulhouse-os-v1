import type { ReactNode } from "react";

import Link from "next/link";

import { workspaceContext } from "@/lib/workspace/server";

import { WorkspaceFailure } from "./context-view";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const context = await workspaceContext(false).catch(() => null);
  if (!context) return <WorkspaceFailure />;
  return (
    <div className="bg-background text-foreground min-h-dvh md:grid md:h-dvh md:grid-cols-[72px_minmax(0,1fr)] lg:grid-cols-[256px_minmax(0,1fr)] md:grid-rows-[64px_minmax(0,1fr)]">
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
        <nav aria-label="Käyttäjävalikko" className="flex flex-wrap gap-2 md:flex-col">
          <Link className="inline-flex min-h-11 items-center underline" href="/workspace">
            Työtila
          </Link>
          <Link className="inline-flex min-h-11 items-center underline" href="/workspace/profile">
            Oma profiili
          </Link>
          <Link className="inline-flex min-h-11 items-center underline" href="/workspace/settings">
            Asetukset
          </Link>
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
