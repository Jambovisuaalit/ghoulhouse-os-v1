import { z } from "zod";

export const statuses = ["EPÄSELVÄ", "OK", "HOLD", "ESTO"] as const;
export const idSchema = z.uuid();
export const businessIdSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/\s/g, "").replace(/^(\d{7})(\d)$/, "$1-$2"))
  .pipe(z.string().regex(/^\d{7}-\d$/))
  .refine((value) => {
    const weights = [7, 9, 10, 5, 8, 4, 2];
    const remainder = weights.reduce((sum, weight, index) => sum + Number(value[index]) * weight, 0) % 11;
    return remainder !== 1 && Number(value[8]) === (remainder === 0 ? 0 : 11 - remainder);
  }, "Virheellinen Y-tunnus");
const shortText = z.string().trim().max(120);
export const companyInput = z.object({
  business_id: businessIdSchema,
  name: z.string().trim().min(1).max(200),
  municipality: shortText,
});
export const detailsInput = companyInput.omit({ business_id: true }).extend({
  website_domain: z
    .string()
    .trim()
    .toLowerCase()
    .transform((value) => value.replace(/^www\./, ""))
    .pipe(
      z
        .string()
        .max(253)
        .regex(/^$|^[a-z0-9äöå.-]+$/),
    ),
  industry: z.enum(["remodeling", "other", "unknown"]),
  employees: z.union([z.literal("").transform(() => null), z.coerce.number().int().min(0).max(1000000)]),
  uusimaa: z.boolean(),
  projects_over_3000: z.boolean(),
  decision_maker_verified: z.boolean(),
  next_action: z.string().trim().max(500),
});
export const companySchema = z.object({
  id: idSchema,
  ...companyInput.shape,
  website_domain: z.string(),
  industry: z.enum(["remodeling", "other", "unknown"]),
  uusimaa: z.boolean(),
  employees: z.number().nullable(),
  projects_over_3000: z.boolean(),
  decision_maker_verified: z.boolean(),
  icp_score: z.number(),
  status: z.enum(statuses),
  status_evidence: z.string(),
  assigned_to: idSchema.nullable(),
  next_action: z.string(),
});
export type Company = z.infer<typeof companySchema>;
export const companyCardSchema = companySchema.extend({
  icp_score: z.number().nullable(),
  updated_at: z.string().refine((value) => Number.isFinite(Date.parse(value))),
  customer_check: z.enum(["unknown", "clear", "blocked"]),
  contact_check: z.enum(["unknown", "clear", "blocked"]),
  marketing_check: z.enum(["unknown", "clear", "blocked"]),
});
export type CompanyCardDetails = z.infer<typeof companyCardSchema>;

export const contactInput = z.object({
  name: z.string().trim().min(1).max(200),
  title: shortText,
  email: z.union([z.literal(""), z.email().max(254)]),
  phone: z.string().trim().max(50),
});
export const contactSchema = contactInput.extend({ id: idSchema, company_id: idSchema });
export type Contact = z.infer<typeof contactSchema>;
export const historyInput = z.object({
  kind: z.enum(["contact", "followup", "history", "opt_out"]),
  channel: z.enum(["phone", "email", "whatsapp", "other"]),
  note: z.string().trim().min(1).max(1000),
});
export const historySchema = historyInput.extend({ id: idSchema, occurred_at: z.string() });
export const reportSchema = z.object({
  id: idSchema,
  created_at: z.string(),
  inserted_count: z.number(),
  duplicate_ids: z.array(businessIdSchema),
});

// Strict header and bounded parser; supports semicolon/comma, quoted fields and escaped double quotes.
export function parseCompanyCsv(input: string) {
  const source = input.replace(/^\uFEFF/, "").trim();
  if (source.length > 10000) throw new Error("CSV too large");
  const header = source.split(/\r?\n/, 1)[0];
  const separator = header === "business_id;name;municipality" ? ";" : ",";
  if (header !== ["business_id", "name", "municipality"].join(separator)) throw new Error("Invalid header");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let state: "plain" | "quoted" | "closed" = "plain";
  const pushField = () => {
    row.push(field);
    field = "";
    state = "plain";
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (state === "quoted") {
      if (char === '"' && source[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        state = "closed";
      } else {
        field += char;
      }
    } else if (char === separator) {
      pushField();
    } else if (char === "\r" || char === "\n") {
      if (char === "\r" && source[i + 1] === "\n") i++;
      pushRow();
    } else if (char === '"' && field === "" && state === "plain") {
      state = "quoted";
    } else {
      if (state === "closed" || char === '"') throw new Error("Invalid CSV quoting");
      field += char;
    }
  }
  if (state === "quoted") throw new Error("Unterminated quoted field");
  pushRow();
  if (rows.length < 2 || rows.length > 51) throw new Error("Invalid CSV row count");
  return rows.slice(1).map((cells) => {
    if (cells.length !== 3) throw new Error("Invalid CSV row");
    return companyInput.parse({ business_id: cells[0], name: cells[1], municipality: cells[2] });
  });
}
