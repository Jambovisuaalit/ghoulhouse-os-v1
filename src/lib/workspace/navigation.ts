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
    title: "Tuotteet ja hinnastot",
    href: "/workspace/commercial/catalog",
    group: "Myynti",
    icon: "offers",
    permission: "sales.read",
  },
  {
    title: "Kaupallinen näyttö",
    href: "/workspace/commercial/evidence",
    group: "Myynti",
    icon: "contracts",
    permission: "sales.read",
  },
  {
    title: "Jäsenet ja oikeudet",
    href: "/workspace/organization/members",
    group: "Yrityksen hallinta",
    icon: "members",
    permission: "organization.members_read",
  },
  { title: "Asetukset", href: "/workspace/settings", group: "Yrityksen hallinta", icon: "settings" },
] as const satisfies readonly { title: string; href: string; group: string; icon: string; permission?: Permission }[];
export type WorkspaceRoute = (typeof workspaceRoutes)[number];
export function permittedRoutes(permissions: readonly Permission[]) {
  return workspaceRoutes.filter((route) => !("permission" in route) || permissions.includes(route.permission));
}
export function routeTitle(pathname: string) {
  if (pathname === "/workspace/commercial/evidence") return "Kaupallinen näyttö";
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
