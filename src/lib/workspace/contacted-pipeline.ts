import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import { loadCompanyOwnerLabels } from "@/lib/crm/company-registry";

export const reviewTitles = [
  "Tarkista lähetetyn kylmäviestin vastaus ja sovittu kartoitus (ei uusi ensikontakti)",
  "Tarkista seurannan lupa ja sovittu seuraava toimi",
];
const taskSchema = z.object({
  id: z.uuid(),
  prospect_id: z.uuid(),
  assigned_to: z.uuid(),
  due_at: z.string().nullable(),
});
const prospectSchema = z.object({ id: z.uuid(), company_id: z.uuid().nullable() });
const companySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  status: z.string(),
  next_action: z.string(),
  assigned_to: z.uuid().nullable(),
  customer_check: z.string(),
  marketing_check: z.string(),
});
const historySchema = z.object({
  company_id: z.uuid(),
  kind: z.string(),
  channel: z.string(),
  note: z.string(),
  occurred_at: z.string(),
});
export type ContactedTask = z.infer<typeof taskSchema>;
export type ContactedProspect = z.infer<typeof prospectSchema>;
export type ContactedCompany = z.infer<typeof companySchema>;
export type ContactedHistory = z.infer<typeof historySchema>;

// A logged contact is evidence, not an open or qualified sales opportunity.
export function contactedRows(
  tasks: ContactedTask[],
  prospects: ContactedProspect[],
  companies: ContactedCompany[],
  history: ContactedHistory[],
  open: Set<string>,
  suppressed: Set<string>,
) {
  const results = new Map<
    string,
    { task: ContactedTask; company: ContactedCompany; prospectId: string; lastContact: string }
  >();
  for (const task of tasks) {
    const prospect = prospects.find((p) => p.id === task.prospect_id);
    const company = companies.find((c) => c.id === prospect?.company_id);
    if (
      !prospect ||
      !company ||
      company.status !== "HOLD" ||
      company.customer_check === "blocked" ||
      company.marketing_check === "blocked" ||
      open.has(company.id) ||
      suppressed.has(company.id) ||
      results.has(company.id)
    )
      continue;
    const last = history.find(
      (h) =>
        h.company_id === company.id &&
        (h.kind === "contact" ||
          h.kind === "followup" ||
          (h.kind === "history" && h.channel === "email" && h.note.includes("Gmail SENT"))),
    );
    if (last) results.set(company.id, { task, company, prospectId: prospect.id, lastContact: last.occurred_at });
  }
  return [...results.values()];
}

export async function loadContactedPipeline(client: SupabaseClient, org: string, user: string, open: Set<string>) {
  await requirePermission(client, org, "sales.read");
  const management = await requirePermission(client, org, "management.read").then(
    () => true,
    () => false,
  );
  let taskQuery = client
    .from("sales_tasks")
    .select("id,prospect_id,assigned_to,due_at")
    .eq("organization_id", org)
    .eq("status", "open")
    .in("title", reviewTitles);
  if (!management) taskQuery = taskQuery.eq("assigned_to", user);
  const taskResult = await taskQuery.order("due_at", { nullsFirst: false }).order("id").limit(200);
  if (taskResult.error) throw new Error("Contact review task source unavailable");
  const tasks = z.array(taskSchema).parse(taskResult.data);
  if (!management && tasks.some((task) => task.assigned_to !== user)) throw new Error("Task subject mismatch");
  if (!tasks.length) return { rows: [], names: new Map<string, string>() };
  const prospectResult = await client
    .from("prospects")
    .select("id,company_id")
    .eq("organization_id", org)
    .in("id", [...new Set(tasks.map((task) => task.prospect_id))]);
  if (prospectResult.error) throw new Error("Prospect source unavailable");
  const prospects = z.array(prospectSchema).parse(prospectResult.data);
  const ids = [...new Set(prospects.flatMap((p) => (p.company_id ? [p.company_id] : [])))];
  if (!ids.length) return { rows: [], names: new Map<string, string>() };
  const [companyResult, historyResult, suppressionResult] = await Promise.all([
    client
      .from("crm_companies")
      .select("id,name,status,next_action,assigned_to,customer_check,marketing_check")
      .eq("organization_id", org)
      .in("id", ids),
    client
      .from("crm_contact_history")
      .select("company_id,kind,channel,note,occurred_at")
      .eq("organization_id", org)
      .in("company_id", ids)
      .in("kind", ["contact", "followup", "history"])
      .order("occurred_at", { ascending: false })
      .limit(1000),
    client.from("suppression_list").select("company_id").eq("organization_id", org).in("company_id", ids),
  ]);
  if (companyResult.error || historyResult.error || suppressionResult.error)
    throw new Error("Contact history unable to be verified");
  const companies = z.array(companySchema).parse(companyResult.data);
  const history = z.array(historySchema).parse(historyResult.data);
  const suppressed = new Set(
    z
      .array(z.object({ company_id: z.uuid() }))
      .parse(suppressionResult.data)
      .map((s) => s.company_id),
  );
  const rows = contactedRows(tasks, prospects, companies, history, open, suppressed);
  const names = new Map<string, string>();
  for (let i = 0; i < rows.length; i += 50) {
    const result = await loadCompanyOwnerLabels(
      client,
      org,
      rows.slice(i, i + 50).map((row) => row.company.id),
    );
    for (const [id, name] of result.names) names.set(id, name);
  }
  return { rows, names };
}
