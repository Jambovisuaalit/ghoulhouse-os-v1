import { z } from "zod";

export const tabs = ["overview", "strategy", "calendar", "assistant", "materials", "approvals", "reporting"] as const;
export type ContentTab = (typeof tabs)[number];
export const tabLabels: Record<ContentTab, string> = {
  overview: "Yleiskatsaus",
  strategy: "Strategia",
  calendar: "Julkaisukalenteri",
  assistant: "AI-sisältöavustaja",
  materials: "Materiaalit",
  approvals: "Hyväksynnät",
  reporting: "Raportointi",
};
export const channels = ["instagram_facebook", "instagram", "facebook", "linkedin", "tiktok", "other"] as const;
export const channelLabels: Record<(typeof channels)[number], string> = {
  instagram_facebook: "Instagram + Facebook",
  instagram: "Instagram",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
  other: "Muu",
};
export const formats = ["image", "carousel", "reel", "story", "other"] as const;
export const formatLabels: Record<(typeof formats)[number], string> = {
  image: "Kuva",
  carousel: "Karuselli",
  reel: "Reel",
  story: "Story",
  other: "Muu",
};
export const stages = ["draft", "review", "waiting", "approved", "published", "cancelled"] as const;
export const stageLabels: Record<(typeof stages)[number], string> = {
  draft: "Luonnos",
  review: "Tarkistettava",
  waiting: "Odottaa asiakkaan hyväksyntää",
  approved: "Hyväksyntä kirjattu",
  published: "Julkaisu kirjattu",
  cancelled: "Peruttu",
};
export const uuid = z.uuid();
export const revision = z.coerce.number().int().positive();
export const https = z
  .string()
  .max(1000)
  .refine((v) => {
    if (!v) return true;
    try {
      const u = new URL(v);
      return u.protocol === "https:" && !u.username && !u.password && !/\s/.test(v);
    } catch {
      return false;
    }
  }, "Vain turvallinen HTTPS-linkki");
export const date = z.iso.date();
const time = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/);
const optionalDate = z.union([z.literal(""), date]).transform((x) => x || null);
const optionalInteger = (max: number) =>
  z
    .union([z.literal(""), z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(0).max(max))])
    .transform((x) => (x === "" ? null : x));
const short = (max: number) => z.string().trim().max(max);
const common = {
  id: uuid,
  organization_id: uuid,
  company_id: uuid,
  created_by: uuid,
  updated_by: uuid,
  revision: z.number().int().positive(),
};
const strategyFields = {
  objective: short(1000),
  audience: short(1000),
  tone: short(1000),
  pillars: short(2000),
  quota_notes: short(1000),
  source_url: https,
  brand_url: https,
  material_url: https,
  notes: short(2000),
};
export const strategyInput = z
  .object({ ...strategyFields, monthly_quota: optionalInteger(200) })
  .refine((x) => x.monthly_quota === null || (x.monthly_quota > 0 && x.quota_notes.length > 0));
export const strategyRow = z.object({
  ...common,
  ...strategyFields,
  monthly_quota: z.number().int().positive().max(200).nullable(),
});
const postFields = {
  title: z.string().trim().min(1).max(200),
  pillar: short(200),
  channel: z.enum(channels),
  format: z.enum(formats),
  scheduled_time: time,
  caption: short(3500),
  cta: short(500),
  requirements: short(2000),
  source_url: https,
  canva_url: https,
};
export const postInput = z.object({
  ...postFields,
  scheduled_on: optionalDate,
  is_adaptation: z.enum(["true", "false"]).transform((x) => x === "true"),
  stage: z.enum(["draft", "review"]),
});
export const postRow = z.object({
  ...common,
  ...postFields,
  scheduled_on: date.nullable(),
  is_adaptation: z.boolean(),
  stage: z.enum(stages),
  review_ref: short(500),
  approval_ref: short(500),
  rights_status: z.enum(["pending", "confirmed"]),
  rights_ref: short(500),
  published_on: date.nullable(),
  publication_url: https,
  reach: z.number().int().nonnegative().nullable(),
  engagement: z.number().int().nonnegative().nullable(),
  clicks: z.number().int().nonnegative().nullable(),
  leads: z.number().int().nonnegative().nullable(),
  metrics_source: short(500),
});
export type Strategy = z.infer<typeof strategyRow>;
export type ContentPost = z.infer<typeof postRow>;
export const companyRow = z.object({ id: uuid, name: z.string().min(1), status: z.string() });
export type ContentCompany = z.infer<typeof companyRow>;
export const reviewInput = z
  .object({
    stage: z.enum(["draft", "review", "waiting", "approved", "cancelled"]),
    review_ref: short(500),
    approval_ref: short(500),
    rights_status: z.enum(["pending", "confirmed"]),
    rights_ref: short(500),
  })
  .refine(
    (x) =>
      (x.stage !== "waiting" || x.review_ref.length > 0) &&
      (x.rights_status !== "confirmed" || x.rights_ref.length > 0) &&
      (x.stage !== "approved" ||
        (x.approval_ref.length > 0 && x.rights_status === "confirmed" && x.rights_ref.length > 0)),
  );
export const publicationInput = z.object({ published_on: date, publication_url: https.refine((x) => x.length > 0) });
export const metricsInput = z
  .object({
    reach: optionalInteger(2147483647),
    engagement: optionalInteger(2147483647),
    clicks: optionalInteger(2147483647),
    leads: optionalInteger(2147483647),
    metrics_source: short(500),
  })
  .refine((x) => [x.reach, x.engagement, x.clicks, x.leads].every((y) => y === null) || x.metrics_source.length > 0);
export const selectedMonth = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/);
export const todayHelsinki = () =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Helsinki",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export function monthDays(month: string) {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m, 0)).getUTCDate();
}
export function shiftMonth(month: string, offset: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + offset, 1)).toISOString().slice(0, 7);
}
export function dayOffset(day: string, offset: number) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
export function weekMonday(day: string) {
  const d = new Date(day + "T12:00:00Z");
  return dayOffset(day, -((d.getUTCDay() + 6) % 7));
}
export function contentHref(tab: ContentTab, company?: string, month?: string, view?: string, week?: string) {
  const p = new URLSearchParams({ tab });
  if (company) p.set("company", company);
  if (month) p.set("month", month);
  if (view) p.set("view", view);
  if (week) p.set("week", week);
  return "/workspace/content?" + p.toString();
}
export function contentPrompt(company: ContentCompany | undefined, strategy: Strategy | undefined, request: string) {
  return `Toimi GhoulHouse Oy:n sisältösuunnittelijana. Luo ${request}. Asiakas: ${company?.name ?? "[selvitä asiakas]"}. Tavoite: ${strategy?.objective || "[selvitä]"}. Kohderyhmä: ${strategy?.audience || "[selvitä]"}. Sävy: ${strategy?.tone || "[selvitä]"}. Sisältöpilarit: ${strategy?.pillars || "[selvitä]"}. Kuukausikiintiö: ${strategy?.monthly_quota ?? "[selvitä]"}. Käytä vain varmennettuja faktoja ja hyväksyttyjä kuvia; merkitse epäselvät [SELVITÄ]. Anna otsikko, kanava, formaatti, julkaisuteksti, CTA, materiaalitarve ja ehdotettu aikataulu Suomen ajassa. Älä keksi referenssejä, tunnuslukuja, hintoja tai hyväksyntää. Älä julkaise mitään.`;
}
