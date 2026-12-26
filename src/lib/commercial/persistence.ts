import { z } from "zod";
export const uuid = z.uuid();
export const text = (max: number) => z.string().trim().min(1).max(max);
export const productInput = z.object({
  code: text(80),
  name: text(200),
  description: z.string().max(2000),
  unit: text(80),
  net_unit_cents: z.number().int().min(0).max(1000000000),
  tax_basis_points: z.number().int().min(0).max(10000),
});
export const lineInput = z.object({ product_id: uuid, quantity: z.number().int().min(1).max(9999) });
export const offerRow = z.object({
  id: uuid,
  company_id: uuid,
  opportunity_id: uuid,
  version: z.number().int(),
  title: text(200),
  created_by: uuid,
  created_at: z.string(),
  snapshot: z.object({
    schema_version: z.literal(1),
    currency: z.literal("EUR"),
    rounding: z.literal("line_half_up_v1"),
    company_id: uuid,
    company_name: text(200),
    business_id: z.string(),
    terms: text(8000),
    lines: z
      .array(
        productInput
          .omit({ net_unit_cents: true, tax_basis_points: true })
          .partial()
          .extend({
            name: text(200),
            description: z.string(),
            unit: text(80),
            quantity: z.number().int(),
            net_unit_cents: z.number().int(),
            tax_basis_points: z.number().int(),
            net_cents: z.number().int(),
            tax_cents: z.number().int(),
          }),
      )
      .min(1)
      .max(50),
    net_cents: z.number().int(),
    tax_cents: z.number().int(),
    total_cents: z.number().int(),
  }),
});
export type OfferDocument = z.infer<typeof offerRow>;
export const money = (cents: number) =>
  new Intl.NumberFormat("fi-FI", { style: "currency", currency: "EUR" }).format(cents / 100);
