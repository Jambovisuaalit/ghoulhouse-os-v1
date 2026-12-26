import { z } from "zod";

import { parseCsvRows } from "./production";

// Preserve invalid identity values for manual review, never guess/fuzzy-match a company.
const row = z.object({
  business_id: z.string().trim().max(40),
  name: z.string().trim().min(1).max(200),
  title: z.string().trim().max(120),
  email: z.string().trim().toLowerCase().max(254),
  phone: z.string().trim().max(50),
});
export function parseContactCsv(csv: string) {
  return parseCsvRows(csv, ["business_id", "name", "title", "email", "phone"]).map((item) => row.parse(item));
}
export const importIssues: Record<string, string> = {
  READY: "Valmis tuotavaksi",
  DUPLICATE: "Yhteyshenkilö on jo olemassa, ei muutoksia",
  INVALID_ID: "Y-tunnus puuttuu tai on virheellinen",
  COMPANY_NOT_FOUND: "Yritystä ei löydy tämän organisaation rekisteristä",
  INVALID_CONTACT: "Virheellinen yhteystieto tai nimi",
  IDENTITY_CONFLICT: "Yhteystiedot tai nimi vastaavat ristiriitaisia tietueita",
};
