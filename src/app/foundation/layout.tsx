import type { ReactNode } from "react";

import { sections } from "./sections";
import { ThemeToggle } from "./theme-toggle";

import "./foundation.css";

export default function FoundationLayout({ children }: { children: ReactNode }) {
  return (
    <div className="gh-shell">
      <aside className="gh-sidebar">
        <a className="text-xl font-bold" href="/foundation">
          GhoulHouse OS
        </a>
        <nav aria-label="Työtilan navigaatio" className="mt-6 flex flex-wrap gap-2 lg:flex-col">
          {sections.map((section, index) => (
            <a className="gh-nav-link" href={`/foundation#module-${index}`} key={section}>
              {section}
            </a>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="gh-topbar">
          <span className="text-sm font-medium">Sisäinen työtila</span>
          <ThemeToggle />
        </header>
        <main className="min-w-0 p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
