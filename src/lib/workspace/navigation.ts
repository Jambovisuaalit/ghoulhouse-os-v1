import type { Permission } from "@/lib/auth/authorization";

export const workspaceRoutes = [
  { title: "Haku", href: "/workspace/search", group: "Yleiskatsaus", icon: "search", permission: "sales.read" },
  { title: "Työpöytä", href: "/workspace", group: "Yleiskatsaus", icon: "home" },
  { title: "Omat tehtävät", href: "/workspace/tasks", group: "Yleiskatsaus", icon: "tasks", permission: "sales.read" },
  {
    title: "Yritysrekisteri",
    href: "/workspace/crm/companies",
    group: "Myynti",
    icon: "companies",
    permission: "sales.read",
  },
  { title: "Kontaktit", href: "/workspace/crm/contacts", group: "Myynti", icon: "contacts", permission: "sales.read" },
  { title: "Oma myyntijono", href: "/workspace/crm/queue", group: "Myynti", icon: "queue", permission: "sales.read" },
  {
    title: "Myyntiputki",
    href: "/workspace/sales/kanban",
    group: "Myynti",
    icon: "pipeline",
    permission: "sales.read",
  },
  {
    title: "Tarjoukset",
    href: "/workspace/commercial/offers",
    group: "Myynti",
    icon: "offers",
    permission: "sales.read",
  },
  {
    title: "Sopimukset",
    href: "/workspace/commercial/contracts",
    group: "Myynti",
    icon: "contracts",
    permission: "sales.read",
  },
  {
    title: "Asiakkaat",
    href: "/workspace/accounts/overview",
    group: "Asiakkuudet ja tuotanto",
    icon: "accounts",
    permission: "accounts.read",
  },
  {
    title: "Projektit",
    href: "/workspace/projects/overview",
    group: "Asiakkuudet ja tuotanto",
    icon: "projects",
    permission: "production.read",
  },
  {
    title: "Sisällöntuotanto",
    href: "/workspace/production/overview",
    group: "Asiakkuudet ja tuotanto",
    icon: "production",
    permission: "production.read",
  },
  {
    title: "Materiaalikirjasto",
    href: "/workspace/assets/grid",
    group: "Asiakkuudet ja tuotanto",
    icon: "assets",
    permission: "production.read",
  },
  {
    title: "Talous",
    href: "/workspace/finance/overview",
    group: "Yrityksen hallinta",
    icon: "finance",
    permission: "finance.read",
  },
  {
    title: "Henkilöstö",
    href: "/workspace/hr/overview",
    group: "Yrityksen hallinta",
    icon: "hr",
    permission: "hr.read",
  },
  {
    title: "Raportointi",
    href: "/workspace/reports/ceo",
    group: "Yrityksen hallinta",
    icon: "reports",
    permission: "management.read",
  },
  {
    title: "Jäsenet ja oikeudet",
    href: "/workspace/organization/members",
    group: "Yrityksen hallinta",
    icon: "members",
    permission: "organization.members_read",
  },
  {
    title: "Järjestelmänhallinta",
    href: "/workspace/admin/health",
    group: "Yrityksen hallinta",
    icon: "settings",
    permission: "technical.read",
  },
  { title: "Asetukset", href: "/workspace/settings", group: "Yrityksen hallinta", icon: "settings" },
] as const satisfies readonly { title: string; href: string; group: string; icon: string; permission?: Permission }[];
export type WorkspaceRoute = (typeof workspaceRoutes)[number];

// Navigation readiness is independent of permission checks. Routes and server-side guards remain intact.
const primaryNavigation = new Set<string>([
  "/workspace/search",
  "/workspace",
  "/workspace/tasks",
  "/workspace/crm/companies",
  "/workspace/crm/contacts",
  "/workspace/crm/queue",
  "/workspace/sales/kanban",
  "/workspace/commercial/offers",
  "/workspace/commercial/contracts",
  "/workspace/organization/members",
  "/workspace/settings",
]);

export const commercialNavigation = new Set<string>(["catalog", "offers", "generator", "contracts"]);
export const organizationNavigation = new Set<string>(["overview", "members", "roles", "permissions", "audit"]);
export const salesNavigation = new Set<string>(["kanban"]);

export function permittedRoutes(permissions: readonly Permission[]) {
  return workspaceRoutes.filter(
    (route) =>
      primaryNavigation.has(route.href) && (!("permission" in route) || permissions.includes(route.permission)),
  );
}
export function routeTitle(pathname: string) {
  if (pathname === "/workspace/profile") return "Oma profiili";
  if (pathname === "/workspace/search") return "Haku";
  if (pathname === "/workspace/crm/create") return "Uusi yritys";
  if (pathname === "/workspace/crm/company") return "Yritysprofiili";
  if (pathname.startsWith("/workspace/crm/revenue")) return "Tutkimus ja myyntiprosessi";
  if (pathname === "/workspace/commercial/generator") return "Uusi tarjous";
  if (pathname === "/workspace/commercial/catalog" || pathname === "/workspace/commercial/prices")
    return "Tuotteet ja hinnastot";
  return workspaceRoutes.find((r) => r.href === pathname)?.title ?? "Työtila";
}
