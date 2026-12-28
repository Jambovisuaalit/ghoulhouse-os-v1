import { z } from "zod";
export const contractStatuses = ["draft", "sent", "accepted", "active", "ended"] as const;
export type ContractStatus = (typeof contractStatuses)[number];
export const contractLabels = {
  draft: "Luonnos",
  sent: "Lähetetty",
  accepted: "Hyväksytty",
  active: "Aktiivinen",
  ended: "Päättynyt",
} as const;
export const nextContractStatus = {
  draft: "sent",
  sent: "accepted",
  accepted: "active",
  active: "ended",
  ended: null,
} as const;
export const contractStatusRow = z.object({
  id: z.uuid(),
  offer_id: z.uuid(),
  company_id: z.uuid(),
  created_at: z.string(),
  status: z.enum(contractStatuses),
  changed_at: z.string(),
});
export const contractEventRow = z.object({
  id: z.uuid(),
  contract_id: z.uuid(),
  status: z.enum(["sent", "accepted", "active", "ended"]),
  evidence_reference: z.string(),
  evidence_note: z.string(),
  changed_at: z.string(),
});
export const contractEvidence = z.object({
  status: z.enum(["sent", "accepted", "active", "ended"]),
  evidence_reference: z
    .url()
    .max(1000)
    .refine((value) => {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password;
    }),
  evidence_note: z.string().trim().min(1).max(1000),
  verified: z.literal(true),
});
export const evidenceLabels = {
  sent: "Lähetyksen todenne",
  accepted: "Asiakkaan kirjallinen hyväksyntä",
  active: "Vahvistettu voimaantulo tai aloitus",
  ended: "Päättymisen tai irtisanomisen todenne",
} as const;
