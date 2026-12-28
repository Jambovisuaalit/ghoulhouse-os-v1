import { z } from "zod";

import { idSchema } from "./production";
export const requiredText = (max: number) => z.string().trim().min(1).max(max);
export const nextAction = requiredText(500);
export const sourceUrl = z
  .url()
  .max(2000)
  .refine((value) => {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
  }, "Anna http(s)-lähdeosoite ilman tunnuksia");
export const checksSchema = z.object({
  customer_check: z.enum(["unknown", "clear", "blocked"]),
  contact_check: z.enum(["unknown", "clear", "blocked"]),
  marketing_check: z.enum(["unknown", "clear", "blocked"]),
});
export const opportunityUpdate = z.object({ stage_id: idSchema, title: requiredText(200), next_action: nextAction });
export const optionalOpportunityId = z
  .union([z.literal("").transform(() => null), idSchema])
  .optional()
  .transform((value) => value ?? null);
export const taskInput = z.object({
  opportunity_id: optionalOpportunityId,
  title: requiredText(200),
  due_at: z.union([z.literal("").transform(() => null), z.iso.datetime()]),
});
