"use client";

import type { MouseEvent } from "react";
import { useId, useState } from "react";

import Link from "next/link";

import {
  BriefcaseBusiness,
  Building2,
  ChartNoAxesCombined,
  ChevronDown,
  House,
  PanelLeftClose,
  Settings,
  Wallet,
} from "lucide-react";

import {
  activeMenuId,
  canonicalNavigationPath,
  type WorkspaceMenuGroup,
  type WorkspaceMenuId,
} from "@/lib/workspace/navigation";

const menuIcons = {
  desk: House,
  crm: Building2,
  sales: ChartNoAxesCombined,
  accounts: BriefcaseBusiness,
  finance: Wallet,
  admin: Settings,
};

export function WorkspaceNavigation({
  groups,
  pathname,
  onNavigate,
}: {
  groups: readonly WorkspaceMenuGroup[];
  pathname: string;
  onNavigate?: (href: string) => void;
}) {
  const id = useId();
  const active = activeMenuId(pathname);
  const canonical = canonicalNavigationPath(pathname);
  const [expanded, setExpanded] = useState<WorkspaceMenuId | undefined>(() =>
    groups.some((group) => group.id === active) ? active : groups[0]?.id,
  );

  function navigate(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    )
      return;
    onNavigate?.(href);
  }

  return (
    <nav aria-label="Käyttäjävalikko" className="gh-workspace-nav">
      {groups.map((group) => {
        const Icon = menuIcons[group.id];
        const shown = expanded === group.id;
        const panelId = `${id}-${group.id}`;
        return (
          <section key={group.id} data-menu={group.id} className="gh-nav-group">
            <button
              type="button"
              className="gh-nav-parent"
              aria-expanded={shown}
              aria-controls={panelId}
              data-active={active === group.id}
              onClick={() => setExpanded(shown ? undefined : group.id)}
            >
              <Icon aria-hidden="true" />
              <span>{group.title}</span>
              <ChevronDown className="gh-nav-chevron" aria-hidden="true" />
            </button>
            <div className="gh-nav-children" id={panelId} hidden={!shown}>
              {group.routes.map((route) => (
                <Link
                  key={route.href}
                  href={route.href}
                  aria-current={route.href === pathname ? "page" : route.href === canonical ? "location" : undefined}
                  onClick={(event) => navigate(event, route.href)}
                >
                  {route.title}
                </Link>
              ))}
              {group.availability && <p className="gh-nav-unavailable">{group.availability}</p>}
            </div>
          </section>
        );
      })}
      <form action="/auth/logout" method="post">
        <button type="submit">
          <PanelLeftClose aria-hidden="true" />
          Kirjaudu ulos
        </button>
      </form>
    </nav>
  );
}
