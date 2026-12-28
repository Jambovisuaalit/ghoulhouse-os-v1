import { z } from "zod";

import { businessIdSchema, idSchema } from "./production";

export const intakeBuckets = {
  linked: "Linkitetyt",
  unidentified: "Tunnistamattomat",
  verify: "Varmennettavat",
  blocked: "Estetyt",
} as const;
export const intakeBucket = z.enum(["linked", "unidentified", "verify", "blocked"]);
export const intakeFields = "id,source_kind,name,business_id,domain,review_status,linked_company_id,created_at,bucket";
export const intakeRow = z.object({
  id: idSchema,
  source_kind: z.enum(["prospect", "suppression"]),
  name: z.string(),
  business_id: businessIdSchema.nullable(),
  domain: z.string(),
  review_status: z.enum(["EPÄSELVÄ", "HOLD", "ESTO"]),
  linked_company_id: idSchema.nullable(),
  created_at: z.string(),
  bucket: intakeBucket,
});
export function intakeSnapshot(row: z.infer<typeof intakeRow>) {
  return {
    name: row.name,
    business_id: row.business_id,
    domain: row.domain,
    review_status: row.review_status,
    linked_company_id: row.linked_company_id,
  };
}
export const identityInput = z.object({
  intake_id: idSchema,
  business_id: businessIdSchema,
  official_name: z.string().trim().min(1).max(200),
  source_ref: z
    .string()
    .trim()
    .min(8)
    .max(500)
    .refine(
      (v) =>
        !/[?#]/.test(v) &&
        !v.includes("://") &&
        [...v].every((char) => char.charCodeAt(0) >= 32 && char.charCodeAt(0) !== 127),
    ),
  review_note: z.string().trim().min(10).max(1000),
  attested: z.literal("on"),
  expected: z
    .string()
    .max(2000)
    .transform((v) => JSON.parse(v) as unknown)
    .pipe(
      z
        .object({
          name: z.string(),
          business_id: z.string().nullable(),
          domain: z.string(),
          review_status: z.enum(["EPÄSELVÄ", "HOLD", "ESTO"]),
          linked_company_id: idSchema.nullable(),
        })
        .strict(),
    ),
});
