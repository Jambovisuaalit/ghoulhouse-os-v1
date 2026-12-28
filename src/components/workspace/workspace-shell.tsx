"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Bell,
  Building2,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  CircleUserRound,
  ClipboardCheck,
  House,
  Menu,
  Plus,
  Search,
  TrendingUp,
  X,
} from "lucide-react";

import { ThemeToggle } from "@/app/foundation/theme-toggle";
import { CommandMenu } from "@/components/ghoulhouse/command-menu";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { WorkspaceOrganization } from "@/lib/workspace/context";
import {
  activeMenuId,
  canonicalNavigationPath,
  routeTitle,
  type WorkspaceMenuGroup,
  workspaceMenuDefinitions,
} from "@/lib/workspace/navigation";

import { WorkspaceNavigation } from "./workspace-navigation";

export function WorkspaceShell({
  groups,
  organizations,
  activeOrganization,
  displayName,
  canSearch,
  canCreate,
  notifications,
  personalOperations = false,
  children,
}: {
  groups: readonly WorkspaceMenuGroup[];
  organizations: WorkspaceOrganization[];
  activeOrganization: string;
  displayName: string;
  canSearch: boolean;
  canCreate: boolean;
  notifications: { id: string; title: string; href: string }[] | null;
  personalOperations?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [currentHash, setCurrentHash] = useState("");
  const main = useRef<HTMLElement>(null);
  const dirtyRef = useRef(new Set<HTMLElement>());
  const previousPath = useRef(pathname);
  const focusAfterNavigation = useRef(false);
  const suppressMobileFocusRestore = useRef(false);
  const title = routeTitle(pathname);
  const currentGroup = workspaceMenuDefinitions.find((group) => group.id === activeMenuId(pathname));
  const routes = groups.flatMap((group) => group.routes);
  const org = organizations.find((o) => o.id === activeOrganization);
  const canonical = canonicalNavigationPath(pathname);
  const personalHome = personalOperations && canonical === "/workspace";
  const personalHref = (anchor: string) => (personalHome ? `#${anchor}` : `/workspace#${anchor}`);
  const mobileLinks = personalOperations
    ? [
        { href: personalHref("oma-aloitus"), title: "Etusivu", icon: House },
        { href: personalHref("tyoaikataulu"), title: "Kalenteri", icon: CalendarDays },
        { href: personalHref("omat-tyotehtavat"), title: "Tehtävät", icon: ClipboardCheck },
        { href: personalHref("tyon-ohjeet"), title: "Ohjeet", icon: CircleHelp },
      ]
    : [
        { href: "/workspace", title: "Koti", icon: House },
        { href: "/workspace/tasks", title: "Tehtävät", icon: ClipboardCheck },
        { href: "/workspace/crm/companies", title: "Yritykset", icon: Building2 },
        { href: "/workspace/sales/kanban", title: "Myynti", icon: TrendingUp },
      ].filter((link) => routes.some((route) => route.href === link.href));

  useEffect(() => {
    if (!personalHome) {
      setCurrentHash("");
      return;
    }
    const syncHash = () => setCurrentHash(window.location.hash);
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [personalHome]);
  useEffect(() => {
    function changed(event: Event) {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('form[method="post"]') && target.closest("main")) {
        dirtyRef.current.add(target);
        setDirty(true);
      }
    }
    function unload(event: BeforeUnloadEvent) {
      if (dirtyRef.current.size > 0) {
        event.preventDefault();
        event.returnValue = "";
      }
    }
    function submit(event: SubmitEvent) {
      if (event.defaultPrevented) return;
      const target = event.target;
      const saving = target instanceof HTMLFormElement && target.method === "post" && target.closest("main");
      if (
        !saving &&
        dirtyRef.current.size > 0 &&
        !window.confirm("Sinulla on tallentamattomia muutoksia. Jatketaanko tallentamatta?")
      ) {
        event.preventDefault();
        return;
      }
      dirtyRef.current.clear();
      setDirty(false);
    }
    function navigate(event: MouseEvent) {
      if (dirtyRef.current.size === 0 || !(event.target instanceof Element)) return;
      const anchor = event.target.closest("a[href]");
      if (
        !anchor ||
        anchor.getAttribute("href")?.startsWith("#") ||
        anchor.getAttribute("target") === "_blank" ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      if (!window.confirm("Sinulla on tallentamattomia muutoksia. Poistutaanko sivulta?")) {
        event.preventDefault();
        event.stopPropagation();
      } else {
        dirtyRef.current.clear();
        setDirty(false);
      }
    }
    document.addEventListener("input", changed);
    document.addEventListener("change", changed);
    document.addEventListener("submit", submit);
    document.addEventListener("click", navigate, true);
    window.addEventListener("beforeunload", unload);
    return () => {
      document.removeEventListener("input", changed);
      document.removeEventListener("change", changed);
      document.removeEventListener("submit", submit);
      document.removeEventListener("click", navigate, true);
      window.removeEventListener("beforeunload", unload);
    };
  }, []);
  useEffect(() => {
    if (previousPath.current !== pathname && focusAfterNavigation.current) {
      main.current?.focus();
      focusAfterNavigation.current = false;
    }
    previousPath.current = pathname;
  }, [pathname]);
  // A mobile dialog should never remain open after crossing onto the desktop sidebar.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  const nav = (mobile = false) => (
    <WorkspaceNavigation
      key={pathname}
      groups={groups}
      pathname={pathname}
      onNavigate={(href) => {
        focusAfterNavigation.current = href !== pathname;
        if (mobile) {
          suppressMobileFocusRestore.current = href !== pathname;
          setOpen(false);
        }
      }}
    />
  );
  return (
    <div className="gh-workspace">
      <a href="#workspace-content" className="gh-skip-link">
        Siirry sisältöön
      </a>
      <aside className="gh-workspace-sidebar">
        <Link className="gh-workspace-logo" href="/workspace" aria-label="GhoulHouse OS – työpöytä">
          GHOULHOUSE<span>OS</span>
        </Link>
        <details className="gh-workspace-org">
          <summary>
            <Building2 aria-hidden="true" />
            <span>{org?.name ?? "Organisaatio"}</span>
            <ChevronDown aria-hidden="true" />
          </summary>
          <form action="/workspace/organization" method="post">
            <label htmlFor="sidebar-org">Vaihda organisaatio</label>
            <select id="sidebar-org" name="organization_id" defaultValue={activeOrganization} required>
              {organizations.map((o) => (
                <option value={o.id} key={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
            <button type="submit">Vaihda</button>
          </form>
        </details>
        {nav()}
        <p className="gh-workspace-sidebar-foot">Yksi työtila. Yhteinen suunta.</p>
      </aside>
      <div className="gh-workspace-body">
        <header className="gh-workspace-toolbar">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gh-mobile-trigger" aria-label="Avaa navigaatio">
                <Menu aria-hidden="true" />
                <span className="sr-only">Valikko</span>
              </Button>
            </DialogTrigger>
            <DialogContent
              className="gh-workspace-dialog"
              style={{ translate: "0px 0px" }}
              showCloseButton={false}
              onCloseAutoFocus={(event) => {
                if (suppressMobileFocusRestore.current) {
                  suppressMobileFocusRestore.current = false;
                  event.preventDefault();
                  if (!focusAfterNavigation.current) main.current?.focus();
                } else if (window.matchMedia("(min-width: 1024px)").matches) {
                  event.preventDefault();
                  main.current?.focus();
                }
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <DialogTitle>Navigaatio</DialogTitle>
                <DialogClose asChild>
                  <Button variant="outline" aria-label="Sulje navigaatio">
                    <X />
                    Sulje
                  </Button>
                </DialogClose>
              </div>
              <DialogDescription>{org?.name ?? "Valitse organisaatio"}</DialogDescription>
              <Link href="/auth/select-organization" onClick={() => setOpen(false)}>
                Vaihda organisaatio
              </Link>
              {nav(true)}
            </DialogContent>
          </Dialog>
          <Link className="gh-mobile-brand" href="/workspace" aria-label="GhoulHouse OS – työpöytä">
            GH<span>OS</span>
          </Link>
          <div className="gh-toolbar-title">
            {title}
            <span>{org?.name}</span>
          </div>
          <div className="gh-workspace-tools">
            {canSearch && (
              <search aria-label="Haku työtilasta">
                <form action="/workspace/search" className="gh-toolbar-search">
                  <label htmlFor="workspace-search" className="sr-only">
                    Hae yrityksiä, kontakteja ja tehtäviä
                  </label>
                  <Search aria-hidden="true" />
                  <input
                    id="workspace-search"
                    name="q"
                    type="search"
                    maxLength={100}
                    placeholder="Hae työtilasta…"
                    required
                  />
                  <button type="submit" className="sr-only">
                    Hae työtilasta
                  </button>
                </form>
              </search>
            )}
            <CommandMenu commands={routes.map((r) => ({ id: r.href, label: r.title, href: r.href }))} />
            {canSearch && (
              <Link
                className="gh-mobile-search gh-icon-action"
                href="/workspace/search"
                aria-label="Hae yrityksiä, kontakteja ja tehtäviä"
              >
                <Search aria-hidden="true" />
              </Link>
            )}
            {canCreate && (
              <details className="gh-user-menu gh-create-menu">
                <summary aria-label="Uusi tietue">
                  <Plus aria-hidden="true" />
                  <span>Uusi</span>
                  <ChevronDown aria-hidden="true" />
                </summary>
                <div>
                  <Link href="/workspace/crm/create">Uusi yritys</Link>
                  <Link href="/workspace/commercial/generator">Uusi tarjous</Link>
                  <Link href="/workspace/crm/revenue">Tutkimus ja myyntitehtävät</Link>
                </div>
              </details>
            )}
            {canSearch && (
              <details className="gh-user-menu gh-notifications">
                <summary aria-label="Omat tehtäväilmoitukset">
                  <Bell aria-hidden="true" />
                  <span>{notifications ? notifications.length : "—"}</span>
                </summary>
                <div>
                  <h2 className="p-2 font-semibold">Omat avoimet tehtävät</h2>
                  {notifications === null ? (
                    <p role="status">Tietoja ei voitu ladata.</p>
                  ) : (
                    <>
                      {!notifications.length && <p className="p-2">Ei avoimia tehtäviä.</p>}
                      {notifications.map((n) => (
                        <Link href={n.href} key={n.id}>
                          {n.title}
                        </Link>
                      ))}
                    </>
                  )}
                  <Link href="/workspace/tasks">Näytä tehtävät</Link>
                </div>
              </details>
            )}
            <div className="gh-toolbar-theme">
              <ThemeToggle />
            </div>
            <details className="gh-user-menu">
              <summary aria-label={`Käyttäjä: ${displayName}`}>
                <CircleUserRound aria-hidden="true" />
                <span>{displayName}</span>
                <ChevronDown aria-hidden="true" />
              </summary>
              <div>
                <div className="gh-mobile-theme">
                  <ThemeToggle />
                </div>
                <Link href="/workspace/profile">Oma profiili</Link>
                <Link href="/workspace/settings">Asetukset ja salasana</Link>
                <Link href="/auth/select-organization">Vaihda organisaatio</Link>
                <form action="/auth/logout" method="post">
                  <button type="submit">Kirjaudu ulos</button>
                </form>
              </div>
            </details>
          </div>
        </header>
        <main ref={main} id="workspace-content" tabIndex={-1} className="gh-workspace-content">
          <nav aria-label="Työtilan sijainti" className="gh-workspace-breadcrumb">
            <Link href="/workspace">Työpöytä</Link>
            {pathname !== "/workspace" && (
              <>
                <span aria-hidden="true">/</span>
                {currentGroup && currentGroup.id !== "desk" && (
                  <>
                    <span>{currentGroup.title}</span>
                    <span aria-hidden="true">/</span>
                  </>
                )}
                <span aria-current="page">{title}</span>
              </>
            )}
          </nav>
          {dirty && (
            <p role="status" className="gh-unsaved">
              Tallentamattomia muutoksia
            </p>
          )}
          {children}
        </main>
        {mobileLinks.length > 0 && (
          <nav className="gh-mobile-bottom" aria-label="Pikavalinnat">
            {mobileLinks.map(({ href, title: label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => {
                  if (personalHome && href.startsWith("#")) setCurrentHash(href);
                }}
                aria-current={
                  personalOperations
                    ? personalHome && href === (currentHash || "#oma-aloitus")
                      ? "location"
                      : undefined
                    : canonical === href
                      ? "page"
                      : undefined
                }
              >
                <Icon aria-hidden="true" />
                <span>{label}</span>
              </Link>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
