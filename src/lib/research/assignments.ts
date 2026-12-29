import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export const researchRow = z.object({
  id: z.uuid(),
  organization_id: z.uuid(),
  company_id: z.uuid(),
  assigned_to: z.uuid(),
  work_task_id: z.uuid(),
  batch_no: z.number().int().min(1).max(999),
  position: z.number().int().min(1).max(10000),
  company_name: z.string(),
  business_id: z.string(),
  website_domain: z.string(),
  municipality: z.string(),
  industry: z.string(),
  employees: z.number().int().nonnegative().nullable(),
  crm_status: z.enum(["OK", "HOLD", "ESTO", "EPÄSELVÄ"]),
  task_title: z.string(),
  task_due_at: z.string().nullable(),
  source_url: z.string(),
  finding: z.string(),
  contact_hint: z.string(),
  assessment: z.enum(["pending", "evidence", "blocker"]),
  state: z.enum(["open", "submitted"]),
  revision: z.number().int().positive(),
  updated_at: z.string(),
  submitted_at: z.string().nullable(),
});
export type ResearchRow = z.infer<typeof researchRow>;
const source = z
  .string()
  .trim()
  .max(1000)
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password && !/\s/.test(value);
    } catch {
      return false;
    }
  });
export const researchSubmission = z
  .object({
    id: z.uuid(),
    revision: z.coerce.number().int().positive(),
    source_url: source,
    finding: z.string().trim().max(2000),
    contact_hint: z.string().trim().max(500),
    assessment: z.enum(["pending", "evidence", "blocker"]),
    action: z.enum(["draft", "submit"]),
  })
  .refine(
    (v) =>
      v.action === "draft" ||
      (v.finding.length > 0 && (v.assessment === "blocker" || (v.assessment === "evidence" && v.source_url !== ""))),
  );

export async function loadResearchAssignments(client: SupabaseClient, org: string, user: string, manager: boolean) {
  let query = client
    .from("crm_research_workspace")
    .select(
      "id,organization_id,company_id,assigned_to,work_task_id,batch_no,position,company_name,business_id,website_domain,municipality,industry,employees,crm_status,task_title,task_due_at,source_url,finding,contact_hint,assessment,state,revision,updated_at,submitted_at",
      { count: "exact" },
    )
    .eq("organization_id", org);
  if (!manager) query = query.eq("assigned_to", user);
  const result = await query.order("batch_no").order("position").order("id").limit(200);
  if (result.error || result.count === null || result.count > 200) throw new Error("Research unavailable");
  const rows = z.array(researchRow).parse(result.data);
  if (
    rows.length !== result.count ||
    new Set(rows.map((r) => r.id)).size !== rows.length ||
    rows.some((r) => r.organization_id !== org || (!manager && r.assigned_to !== user))
  ) {
    throw new Error("Research scope mismatch");
  }
  return rows;
}
