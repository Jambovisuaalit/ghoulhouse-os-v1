import { z } from "zod";

import { idSchema } from "./production";
export const callOutcomes = {
  not_reached: { label: "Ei tavoitettu", next: "Yritä tavoittaa uudelleen" },
  interested: { label: "Kiinnostunut", next: "Sovi tarvekartoitus" },
  not_interested: { label: "Ei kiinnostunut", next: "Arvioi jatkon perusteet ennen uutta yhteydenottoa" },
  discovery_booked: { label: "Kartoitus sovittu", next: "Valmistele sovittu kartoitus" },
  call_later: { label: "Soita myöhemmin", next: "Kirjaa sovittu soittoaika" },
  do_not_contact: { label: "Kontaktointikielto", next: "Ei yhteydenottoja – kontaktointikielto" },
} as const;
export type CallOutcome = keyof typeof callOutcomes;
export const callInput = z.object({
  company_id: idSchema,
  contact_id: z.union([z.literal("").transform(() => null), idSchema]),
  outcome: z.enum(["not_reached", "interested", "not_interested", "discovery_booked", "call_later", "do_not_contact"]),
  next_action: z.string().trim().min(1).max(500),
  note: z.string().trim().max(500),
  request_id: idSchema,
});
export function phoneHref(phone: string): string | null {
  const value = phone.trim();
  if (!/^[+\d ()-]+$/.test(value)) return null;
  const cleaned = value.replace(/[ ()-]/g, "");
  return /^\+?\d{5,20}$/.test(cleaned) ? `tel:${cleaned}` : null;
}
