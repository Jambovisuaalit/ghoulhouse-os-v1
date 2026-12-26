import type { ReactNode } from "react";

import Link from "next/link";

import { portalSections } from "@/lib/portal/registry";
export function PortalShell({ children }: { children: ReactNode }) {
  return (
    <div className="bg-background text-foreground min-h-dvh">
      <header className="bg-card border-b p-4">
        <div className="mx-auto max-w-6xl">
          <p className="text-xl font-bold">GHOULHOUSE</p>
          <nav aria-label="Asiakasportaali" className="flex flex-wrap gap-3">
            {portalSections.map(([id, label]) => (
              <Link
                key={id}
                className="inline-flex min-h-11 items-center underline"
                href={id ? `/portal/${id}` : "/portal"}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4 sm:p-8">{children}</main>
    </div>
  );
}
