"use client";

import type { ReactNode } from "react";
import { useState } from "react";

import { sections } from "./sections";
import { ThemeToggle } from "./theme-toggle";

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="gh-shell" data-collapsed={collapsed} data-mobile-open={mobileOpen}>
      <a className="gh-skip" href="#gh-main">
        Siirry sisältöön
      </a>
      <aside className="gh-sidebar" id="gh-sidebar">
        <a aria-label="GhoulHouse OS" className="gh-brand" href="/foundation">
          <span className="gh-brand-short">GH</span>
          <span className="gh-brand-full">GhoulHouse OS</span>
        </a>
        <nav aria-label="Työtilan navigaatio" className="gh-navigation">
          {sections.map((section, index) => (
            <a
              aria-label={section}
              className="gh-nav-link"
              href={`/foundation#module-${index}`}
              key={section}
              onClick={() => setMobileOpen(false)}
              title={section}
            >
              <span aria-hidden="true" className="gh-nav-number">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="gh-nav-label">{section}</span>
            </a>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="gh-topbar">
          <button
            aria-controls="gh-sidebar"
            aria-expanded={!collapsed}
            className="gh-button gh-desktop-toggle"
            onClick={() => setCollapsed(!collapsed)}
            type="button"
          >
            Sivupalkki
          </button>
          <button
            aria-controls="gh-sidebar"
            aria-expanded={mobileOpen}
            className="gh-button gh-mobile-toggle"
            onClick={() => setMobileOpen(!mobileOpen)}
            type="button"
          >
            Valikko
          </button>
          <span className="gh-workspace-label text-sm font-medium">Sisäinen työtila</span>
          <ThemeToggle />
        </header>
        <main className="min-w-0 p-4 sm:p-8" id="gh-main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
