import { z } from "zod";

const note = z.string().trim().min(1).max(1000);
export const discoveryInput = z.object({
  current_state: note,
  need: note,
  budget: note,
  decision_maker: note,
  timeline: note,
});
export const lossReasons = {
  budget: "Budjetti",
  timing: "Ajankohta",
  no_need: "Ei tarvetta",
  competitor: "Kilpailija",
  no_response: "Ei vastausta",
  other: "Muu",
} as const;
export const lossInput = z.object({
  reason: z.enum(["budget", "timing", "no_need", "competitor", "no_response", "other"]),
  note,
});
export const handoffInput = z.object({ contract_draft_id: z.uuid(), note });
