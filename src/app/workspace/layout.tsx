import type { ReactNode } from "react";

import Link from "next/link";

export const dynamic = "force-dynamic";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-background text-foreground min-h-screen">
      <a href="#workspace-content" className="sr-only focus:not-sr-only focus:block focus:p-3">
        Siirry sisältöön
      </a>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b px-4 py-3 sm:px-8">
        <Link className="font-semibold" href="/workspace">
          GhoulHouse OS · Työtila
        </Link>
        <nav aria-label="Käyttäjävalikko" className="flex flex-wrap items-center gap-4 text-sm">
          <Link className="underline" href="/auth/select-organization">
            Organisaatio
          </Link>
          <Link className="underline" href="/workspace/profile">
            Oma profiili
          </Link>
          <Link className="underline" href="/workspace/settings">
            Asetukset
          </Link>
          <form action="/auth/logout" method="post">
            <button className="min-h-11 rounded-md border px-3" type="submit">
              Kirjaudu ulos
            </button>
          </form>
        </nav>
      </header>
      <main id="workspace-content" tabIndex={-1} className="mx-auto max-w-5xl space-y-6 p-4 sm:p-8">
        {children}
      </main>
    </div>
  );
}
