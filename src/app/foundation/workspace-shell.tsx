"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { ModuleIcon } from "./module-icon";
import { sections } from "./sections";
import { groups, previewRoutes } from "@/lib/navigation/route-registry";
import { CommandMenu } from "@/components/ghoulhouse/command-menu";
import { ThemeToggle } from "./theme-toggle";

function subscribeToLocation(callback: () => void) {
  window.addEventListener("hashchange", callback);
  window.addEventListener("popstate", callback);
  return () => {
    window.removeEventListener("hashchange", callback);
    window.removeEventListener("popstate", callback);
  };
}

function currentModule() {
  const match = /^#module-(\d+)$/.exec(window.location.hash);
  const index = match ? Number(match[1]) : 0;
  return index < sections.length ? index : 0;
}

export function WorkspaceShell({ children, contextPanel }: { children: ReactNode; contextPanel?: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeModule = useSyncExternalStore(subscribeToLocation, currentModule, () => 0);
  const mobileToggle = useRef<HTMLButtonElement>(null);
  const desktopToggle = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    let lastFocused: Element | null = document.activeElement;
    const rememberFocus = () => {
      lastFocused = document.activeElement;
    };
    const handleResize = () => {
      // Some browsers blur display:none controls before the media-query event.
      const focused = document.activeElement === document.body ? lastFocused : document.activeElement;
      setMobileOpen(false);
      // Never leave focus on a control/link hidden by a responsive breakpoint.
      if (desktop.matches && focused === mobileToggle.current) desktopToggle.current?.focus();
      if (!desktop.matches && (focused === desktopToggle.current || (focused && sidebar.current?.contains(focused)))) {
        mobileToggle.current?.focus();
      }
    };
    document.addEventListener("focusin", rememberFocus);
    desktop.addEventListener("change", handleResize);
    return () => {
      document.removeEventListener("focusin", rememberFocus);
      desktop.removeEventListener("change", handleResize);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    sidebar.current?.querySelector<HTMLAnchorElement>('[aria-current="location"]')?.focus();
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setMobileOpen(false);
      mobileToggle.current?.focus({ preventScroll: true });
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [mobileOpen]);

  function closeMenu() {
    setMobileOpen(false);
    mobileToggle.current?.focus({ preventScroll: true });
  }

  return (
    <div
      className="gh-shell"
      data-collapsed={collapsed}
      data-context={Boolean(contextPanel)}
      data-mobile-open={mobileOpen}
      data-hint-dismissed={hintDismissed}
    >
      <a className="gh-skip" href="#gh-main">
        Siirry sisältöön
      </a>
      <header className="gh-topbar">
        <button
          aria-controls="gh-sidebar"
          aria-expanded={!collapsed}
          className="gh-button gh-desktop-toggle"
          onClick={() => setCollapsed(!collapsed)}
          ref={desktopToggle}
          type="button"
        >
          Sivupalkki
        </button>
        <button
          aria-controls="gh-sidebar"
          aria-expanded={mobileOpen}
          className="gh-button gh-mobile-toggle"
          onClick={() => (mobileOpen ? closeMenu() : setMobileOpen(true))}
          ref={mobileToggle}
          type="button"
        >
          {mobileOpen ? "Sulje valikko" : "Valikko"}
        </button>
        <span className="gh-workspace-label text-sm font-medium">Työtila / {sections[activeModule]}</span>
        <CommandMenu commands={previewRoutes} />
        <ThemeToggle />
      </header>
      <aside
        className="gh-sidebar"
        id="gh-sidebar"
        ref={sidebar}
        onKeyDown={(event) => {
          if (event.key === "Escape") setHintDismissed(true);
        }}
      >
        <a aria-label="GhoulHouse OS" className="gh-brand" href="/foundation">
          <span className="gh-brand-short">GH</span>
          <span className="gh-brand-full">GhoulHouse OS</span>
        </a>
        <nav aria-label="Työtilan navigaatio" className="gh-navigation">
          {groups.map((group) => (
            <div className="gh-nav-group" key={group}>
              <p className="gh-nav-group-label">{group}</p>
              {previewRoutes.filter((route) => route.group === group).map(({ label: section, index, href }) => (
            <a
              aria-current={activeModule === index ? "location" : undefined}
              aria-label={section}
              className="gh-nav-link"
              href={href}
              key={section}
              onClick={(event) => {
                // Preserve native open-in-new-tab/window behavior.
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
                setMobileOpen(false);
                requestAnimationFrame(() => document.getElementById(`module-${index}`)?.focus());
              }}
              data-label={section}
              onFocus={() => setHintDismissed(false)}
              onMouseEnter={() => setHintDismissed(false)}
            >
              <ModuleIcon index={index} />
              <span className="gh-nav-label">{section}</span>
            </a>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 p-4 sm:p-8" id="gh-main" tabIndex={-1}>
        {children}
      </main>
      {contextPanel && <aside className="gh-context-panel" aria-label="Kontekstipaneeli">{contextPanel}</aside>}
    </div>
  );
}
