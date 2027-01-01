import type { Permission } from "@/lib/auth/authorization";

export const workspaceMenuDefinitions = [
  { id: "desk", title: "Työpöytä" },
  { id: "crm", title: "CRM" },
  { id: "sales", title: "Myynti" },
  { id: "accounts", title: "Asiakkuudet" },
  { id: "finance", title: "Talous" },
  { id: "admin", title: "Hallinta" },
] as const;
export type WorkspaceMenuId = (typeof workspaceMenuDefinitions)[number]["id"];
export type WorkspaceRoute = {
  title: string;
  href: string;
  group: WorkspaceMenuId;
  permissions: readonly Permission[];
};

// Explicit allowlist of operational destinations. Menu visibility never replaces page/RPC/RLS authorization.
export const workspaceRoutes = [
  { title: "Yleiskatsaus", href: "/workspace", group: "desk", permissions: [] },
  { title: "Sisältösuunnittelu", href: "/workspace/content", group: "desk", permissions: ["management.read"] },
  { title: "Tutkimusjono", href: "/workspace/research", group: "desk", permissions: ["management.read"] },
  { title: "Haku", href: "/workspace/search", group: "desk", permissions: ["sales.read"] },
  { title: "Omat tehtävät", href: "/workspace/tasks", group: "desk", permissions: ["sales.read"] },
  { title: "CRM-yhteenveto", href: "/workspace/crm/overview", group: "crm", permissions: ["sales.read"] },
  { title: "Yritysrekisteri", href: "/workspace/crm/companies", group: "crm", permissions: ["sales.read"] },
  { title: "Kontaktit", href: "/workspace/crm/contacts", group: "crm", permissions: ["sales.read"] },
  { title: "Tutkimusjono", href: "/workspace/crm/research", group: "crm", permissions: ["sales.read"] },
  { title: "Estolistan tarkistus", href: "/workspace/crm/suppression", group: "crm", permissions: ["sales.read"] },
  { title: "Duplikaattien tarkastus", href: "/workspace/crm/duplicates", group: "crm", permissions: ["sales.read"] },
  { title: "Uusi yritys", href: "/workspace/crm/create", group: "crm", permissions: ["sales.read", "sales.create"] },
  { title: "CSV-tuonti", href: "/workspace/crm/import", group: "crm", permissions: ["sales.read", "sales.create"] },
  { title: "Oma myyntijono", href: "/workspace/crm/queue", group: "sales", permissions: ["sales.read"] },
  { title: "Myyntiputki", href: "/workspace/sales/kanban", group: "sales", permissions: ["sales.read"] },
  { title: "Tutkimus ja myyntiprosessi", href: "/workspace/crm/revenue", group: "sales", permissions: ["sales.read"] },
  { title: "Tarjoukset", href: "/workspace/commercial/offers", group: "sales", permissions: ["sales.read"] },
  {
    title: "Uusi tarjous",
    href: "/workspace/commercial/generator",
    group: "sales",
    permissions: ["sales.read", "sales.create"],
  },
  {
    title: "Aktiiviset asiakkaat",
    href: "/workspace/accounts/customers",
    group: "accounts",
    permissions: ["accounts.read"],
  },
  {
    title: "Sopimusluonnokset",
    href: "/workspace/commercial/contracts",
    group: "accounts",
    permissions: ["sales.read"],
  },
  { title: "Talouden näkymä", href: "/workspace/finance/overview", group: "finance", permissions: ["finance.read"] },
  {
    title: "Tuotteet ja hinnastot",
    href: "/workspace/commercial/catalog",
    group: "finance",
    permissions: ["sales.read"],
  },
  { title: "Organisaation perustiedot", href: "/workspace/organization/overview", group: "admin", permissions: [] },
  {
    title: "Jäsenet ja oikeudet",
    href: "/workspace/organization/members",
    group: "admin",
    permissions: ["organization.members_read"],
  },
  {
    title: "Roolirekisteri",
    href: "/workspace/organization/roles",
    group: "admin",
    permissions: ["organization.members_read"],
  },
  {
    title: "Käyttöoikeusmatriisi",
    href: "/workspace/organization/permissions",
    group: "admin",
    permissions: ["organization.members_read"],
  },
  { title: "Auditointiloki", href: "/workspace/organization/audit", group: "admin", permissions: ["audit.read"] },
  { title: "Oma profiili", href: "/workspace/profile", group: "admin", permissions: [] },
  { title: "Asetukset", href: "/workspace/settings", group: "admin", permissions: [] },
] as const satisfies readonly WorkspaceRoute[];

export const commercialNavigation = new Set<string>(["catalog", "offers", "generator", "contracts"]);
export const organizationNavigation = new Set<string>(["overview", "members", "roles", "permissions", "audit"]);
export const salesNavigation = new Set<string>(["kanban"]);

export const navigationPermissions: readonly Permission[] = [
  ...new Set<Permission>([
    ...workspaceRoutes.flatMap((route) => [...route.permissions]),
    "accounts.read",
    "management.read",
    "management.write",
    "finance.read",
  ]),
];

export function permittedRoutes(permissions: readonly Permission[]): WorkspaceRoute[] {
  return workspaceRoutes.filter(
    (route) =>
      route.permissions.every((permission) => permissions.includes(permission)) ||
      (["/workspace/accounts/customers", "/workspace/finance/overview"].includes(route.href) &&
        permissions.includes("management.read")),
  );
}

export type WorkspaceMenuGroup = {
  id: WorkspaceMenuId;
  title: string;
  routes: readonly WorkspaceRoute[];
  availability?: string;
};

export function permittedMenuGroups(permissions: readonly Permission[]): WorkspaceMenuGroup[] {
  const routes = permittedRoutes(permissions);
  return workspaceMenuDefinitions.flatMap((definition) => {
    const children = routes.filter((route) => route.group === definition.id);
    // A user with a dedicated role can see its section status, but never a link to a stub or a new permission.
    const availability =
      definition.id === "finance" &&
      permissions.includes("finance.read") &&
      !children.some((route) => route.href === "/workspace/finance/overview")
        ? "Laskutus- ja maksutiedot eivät vielä ole käytössä."
        : undefined;
    return children.length || availability ? [{ ...definition, routes: children, availability }] : [];
  });
}

// Existing deep links and legacy aliases stay valid; highlight their canonical operational parent.
const aliases: Readonly<Record<string, string>> = {
  "/workspace/dashboard/management": "/workspace",
  "/workspace/dashboard/accounts": "/workspace",
  "/workspace/dashboard/sales": "/workspace",
  "/workspace/crm/company": "/workspace/crm/companies",
  "/workspace/sales/queue": "/workspace/crm/queue",
  "/workspace/sales/pipeline": "/workspace/sales/kanban",
  "/workspace/commercial/product": "/workspace/commercial/catalog",
  "/workspace/commercial/services": "/workspace/commercial/catalog",
  "/workspace/commercial/prices": "/workspace/commercial/catalog",
  "/workspace/commercial/templates": "/workspace/commercial/catalog",
  "/workspace/commercial/preview": "/workspace/commercial/offers",
  "/workspace/commercial/compare": "/workspace/commercial/offers",
  "/workspace/commercial/approvals": "/workspace/commercial/offers",
  "/workspace/commercial/contract": "/workspace/commercial/contracts",
};

export function canonicalNavigationPath(pathname: string): string {
  if (pathname.startsWith("/workspace/organization/member/")) return "/workspace/organization/members";
  return aliases[pathname] ?? pathname;
}

export function activeMenuId(pathname: string): WorkspaceMenuId | undefined {
  const exact = workspaceRoutes.find((route) => route.href === canonicalNavigationPath(pathname));
  if (exact) return exact.group;
  if (
    pathname.startsWith("/workspace/accounts/") ||
    pathname.startsWith("/workspace/projects/") ||
    pathname.startsWith("/workspace/production/") ||
    pathname.startsWith("/workspace/assets/")
  )
    return "accounts";
  if (pathname.startsWith("/workspace/finance/")) return "finance";
  if (pathname.startsWith("/workspace/sales/")) return "sales";
  if (pathname.startsWith("/workspace/crm/")) return "crm";
  if (
    pathname.startsWith("/workspace/organization/") ||
    pathname.startsWith("/workspace/admin/") ||
    pathname.startsWith("/workspace/hr/") ||
    pathname.startsWith("/workspace/reports/") ||
    pathname.startsWith("/workspace/academy/")
  )
    return "admin";
  return undefined;
}

const legacyTitles: Readonly<Record<string, string>> = {
  "/workspace/accounts/overview": "Asiakkaat",
  "/workspace/projects/overview": "Projektit",
  "/workspace/production/overview": "Sisällöntuotanto",
  "/workspace/assets/grid": "Materiaalikirjasto",
  "/workspace/finance/overview": "Talous",
  "/workspace/hr/overview": "Henkilöstö",
  "/workspace/reports/ceo": "Raportointi",
  "/workspace/admin/health": "Järjestelmänhallinta",
  "/workspace/crm/company": "Yritysprofiili",
};
export function routeTitle(pathname: string): string {
  if (pathname === "/workspace") return "Työpöytä";
  if (pathname === "/workspace/next-action") return "Seuraava toimenpide";
  return (
    legacyTitles[pathname] ??
    workspaceRoutes.find((route) => route.href === canonicalNavigationPath(pathname))?.title ??
    "Työtila"
  );
}
