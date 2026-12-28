import type { Permission } from "../auth/authorization";

export type NavigationGroup = "Työtila" | "Toimitukset" | "Hallinto";
export type ShellRoute = { id: string; label: string; href: string; group: NavigationGroup; index?: number };
export type OperationalRoute = ShellRoute & { permission?: Permission };
export const groups: NavigationGroup[] = ["Työtila", "Toimitukset", "Hallinto"];
// Only implemented routes, never preview anchors or future business modules.
export const operationalRoutes: readonly OperationalRoute[] = [
  { id: "workspace", label: "Työtila", href: "/workspace", group: "Työtila", index: 0 },
  {
    id: "members",
    label: "Organisaation jäsenet",
    href: "/workspace/organization/members",
    group: "Hallinto",
    permission: "organization.members_read",
    index: 6,
  },
  {
    id: "organization",
    label: "Organisaation tiedot",
    href: "/workspace/organization/overview",
    group: "Hallinto",
    index: 3,
  },
  {
    id: "roles",
    label: "Roolirekisteri",
    href: "/workspace/organization/roles",
    group: "Hallinto",
    permission: "organization.members_read",
    index: 6,
  },
  {
    id: "permissions",
    label: "Käyttöoikeusmatriisi",
    href: "/workspace/organization/permissions",
    group: "Hallinto",
    permission: "organization.members_read",
    index: 6,
  },
  {
    id: "audit",
    label: "Auditointiloki",
    href: "/workspace/organization/audit",
    group: "Hallinto",
    permission: "audit.read",
    index: 9,
  },
  { id: "profile", label: "Oma profiili", href: "/workspace/profile", group: "Hallinto", index: 3 },
  { id: "settings", label: "Asetukset", href: "/workspace/settings", group: "Hallinto", index: 12 },
];

export const previewRoutes: readonly ShellRoute[] = (
  [
    ["Työpöytä", "Työtila"],
    ["Myynti ja CRM", "Työtila"],
    ["Markkinointi", "Työtila"],
    ["Asiakkuudet", "Toimitukset"],
    ["Tuotanto", "Toimitukset"],
    ["Talous", "Hallinto"],
    ["Henkilöstö", "Hallinto"],
    ["Koulutus", "Hallinto"],
    ["Raportointi", "Työtila"],
    ["Dokumentit", "Toimitukset"],
    ["Juridiikka ja vaatimustenmukaisuus", "Hallinto"],
    ["AI ja automaatiot", "Hallinto"],
    ["Järjestelmänhallinta", "Hallinto"],
  ] as const
).map(([label, group], index) => ({ id: `module-${index}`, label, group, index, href: `/foundation#module-${index}` }));
