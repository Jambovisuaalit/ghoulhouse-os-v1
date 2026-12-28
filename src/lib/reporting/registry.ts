import type { Permission } from "@/lib/auth/authorization";
export const reports = [
  ["ceo", "CEO Review", "management.read"],
  ["sales", "Myyntianalytiikka", "sales.read"],
  ["prospecting", "Prospektointianalytiikka", "sales.read"],
  ["accounts", "Asiakkuusanalytiikka", "accounts.read"],
  ["production", "Tuotantoanalytiikka", "production.read"],
  ["finance", "Talousraportointi", "finance.read"],
  ["kpi", "KPI-tavoitteet", "management.read"],
  ["exports", "Raporttien vienti", "management.read"],
] as const satisfies readonly (readonly [string, string, Permission])[];
export const adminSections = [
  ["health", "Järjestelmän terveystila"],
  ["integrations", "Integraatiokeskus"],
  ["automations", "Automaatiot"],
  ["jobs", "Taustatyöt"],
  ["logs", "Järjestelmälokit"],
  ["security", "Tietoturvakeskus"],
  ["releases", "Julkaisuhistoria"],
  ["features", "Ominaisuusasetukset"],
] as const;
export const periods = [
  ["week", "Tämä viikko"],
  ["month", "Tämä kuukausi"],
  ["quarter", "Tämä vuosineljännes"],
  ["year", "Tämä vuosi"],
] as const;
export const chartColors = { actual: "#1D4ED8", target: "#817A72", positive: "#15803D", negative: "#B91C1C" } as const;
export const reportMetrics: Record<string, readonly string[]> = {
  ceo: ["Liiketoiminnan poikkeamat", "Päätökset", "Prioriteetit"],
  sales: ["Kontaktoinnit", "Kartoitukset", "Tarjoukset", "Kaupat", "Konversio"],
  prospecting: ["Tutkitut yritykset", "Kvalifioidut", "Estetyt", "Aktivointikelpoiset"],
  accounts: ["Aktiiviset asiakkuudet", "Uusinnat", "Asiakkuusriski"],
  production: ["Toimitusvarmuus", "Kapasiteetti", "Korjauskierrokset"],
  finance: ["Liikevaihto", "Myyntikate", "Kassavirta", "Saatavat"],
  kpi: ["Tavoite", "Toteuma", "Poikkeama"],
};
