"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Bell,
  BriefcaseBusiness,
  Building2,
  ChartNoAxesCombined,
  ChevronDown,
  CircleUserRound,
  ClipboardList,
  FileSignature,
  FileText,
  FolderKanban,
  House,
  Image,
  ListTodo,
  Menu,
  PanelLeftClose,
  Search,
  Settings,
  Users,
  Wallet,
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
import { routeTitle, type WorkspaceRoute } from "@/lib/workspace/navigation";

const icons = {
  search: Search,
  home: House,
  tasks: ListTodo,
  companies: Building2,
  contacts: Users,
  queue: ClipboardList,
  pipeline: ChartNoAxesCombined,
  offers: FileText,
  contracts: FileSignature,
  accounts: BriefcaseBusiness,
  projects: FolderKanban,
  production: ClipboardList,
  assets: Image,
  finance: Wallet,
  hr: Users,
  reports: ChartNoAxesCombined,
  members: Users,
  settings: Settings,
};

export function WorkspaceShell({
  routes,
  organizations,
  activeOrganization,
  displayName,
  canSearch,
  canCreate,
  notifications,
  children,
}: {
  routes: readonly WorkspaceRoute[];
  organizations: WorkspaceOrganization[];
  activeOrganization: string;
  displayName: string;
  canSearch: boolean;
  canCreate: boolean;
  notifications: { id: string; title: string; href: string }[] | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const main = useRef<HTMLElement>(null);
  const dirtyRef = useRef(new Set<HTMLElement>());
  const previousPath = useRef(pathname);
  const focusAfterNavigation = useRef(false);
  const title = routeTitle(pathname);
  const org = organizations.find((o) => o.id === activeOrganization);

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
  const nav = (mobile = false) => (
    <nav aria-label="Käyttäjävalikko" className="gh-workspace-nav">
      {[...new Set(routes.map((r) => r.group))].map((group) => (
        <section key={group}>
          <h2>{group}</h2>
          {routes
            .filter((r) => r.group === group)
            .map((route) => {
              const Icon = icons[route.icon];
              const current = route.href === pathname;
              return (
                <Link
                  key={route.href}
                  href={route.href}
                  aria-current={current ? "page" : undefined}
                  onClick={() => {
                    if (mobile) {
                      focusAfterNavigation.current = route.href !== pathname;
                      setOpen(false);
                    }
                  }}
                >
                  <Icon aria-hidden="true" />
                  <span>{route.title}</span>
                </Link>
              );
            })}
        </section>
      ))}
      <Link href="/workspace/profile" onClick={() => setOpen(false)}>
        <CircleUserRound aria-hidden="true" />
        Oma profiili
      </Link>
      <form action="/auth/logout" method="post">
        <button type="submit">
          <PanelLeftClose aria-hidden="true" />
          Kirjaudu ulos
        </button>
      </form>
    </nav>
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
                <Menu />
                Valikko
              </Button>
            </DialogTrigger>
            <DialogContent
              className="gh-workspace-dialog"
              showCloseButton={false}
              onCloseAutoFocus={(event) => {
                if (focusAfterNavigation.current) event.preventDefault();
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
            <ThemeToggle />
            <details className="gh-user-menu">
              <summary aria-label={`Käyttäjä: ${displayName}`}>
                <CircleUserRound aria-hidden="true" />
                <span>{displayName}</span>
                <ChevronDown aria-hidden="true" />
              </summary>
              <div>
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
                <span aria-current="page">{title}</span>
              </>
            )}
          </nav>
          {dirty && (
            <p role="status" className="gh-unsaved">
              Tallentamattomia muutoksia
            </p>
          )}
          {canCreate && (
            <div className="gh-workspace-quick">
              <Link href="/workspace/crm/create">+ Uusi yritys</Link>
              <Link href="/workspace/commercial/generator">Uusi tarjous</Link>
              <Link href="/workspace/crm/revenue">Tutkimus ja myyntitehtävät</Link>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
