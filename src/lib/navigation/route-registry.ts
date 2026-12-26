import type { Permission } from "../auth/authorization";

export type NavigationGroup = "Työtila" | "Toimitukset" | "Hallinto";
export type OperationalRoute = { id: string; label: string; href: string; group: NavigationGroup; permission: Permission };
export const groups: NavigationGroup[] = ["Työtila", "Toimitukset", "Hallinto"];

// Only verified existing operational routes may be registered here.
// The foundation preview is not an authenticated operational route.
export const operationalRoutes: readonly OperationalRoute[] = [];

export const previewRoutes = [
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
].map(([label, group], index) => ({ id: `module-${index}`, label, group, index, href: `/foundation#module-${index}` }));
