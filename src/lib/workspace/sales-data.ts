import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";

export const taskRow = z.object({
  id: z.uuid(),
  prospect_id: z.uuid(),
  title: z.string(),
  status: z.enum(["open", "done", "cancelled"]),
  due_at: z.string().nullable(),
  assigned_to: z.uuid(),
});
export const stageRow = z.object({
  id: z.uuid(),
  label: z.string(),
  code: z.string().optional(),
  position: z.number().int(),
  outcome: z.enum(["open", "won", "lost"]),
});
export const opportunityRow = z.object({
  id: z.uuid(),
  company_id: z.uuid(),
  prospect_id: z.uuid(),
  title: z.string(),
  stage_id: z.uuid(),
  estimated_monthly_value_cents: z.number().int().nonnegative().nullable(),
  assigned_to: z.uuid(),
  next_action: z.string(),
});
export const companyName = z.object({ id: z.uuid(), name: z.string() });
export const money = (cents: number) =>
  new Intl.NumberFormat("fi-FI", { style: "currency", currency: "EUR" }).format(cents / 100);
export const dateTime = (date: string | null) =>
  date
    ? new Intl.DateTimeFormat("fi-FI", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Helsinki" }).format(
        new Date(date),
      )
    : "Määräaikaa ei ole asetettu";

// Only caller-owned tasks, even for management. Own work is never a global task dump.
export async function ownTasks(client: SupabaseClient, org: string, user: string) {
  await requirePermission(client, org, "sales.read");
  const result = await client
    .from("sales_tasks")
    .select("id,prospect_id,title,status,due_at,assigned_to")
    .eq("organization_id", org)
    .eq("assigned_to", user)
    .order("due_at", { nullsFirst: false })
    .order("id")
    .limit(100);
  if (result.error) throw new Error("Task data unavailable");
  const tasks = z.array(taskRow).parse(result.data);
  if (tasks.some((task) => task.assigned_to !== user)) throw new Error("Task subject mismatch");
  return tasks;
}

export async function searchSales(client: SupabaseClient, org: string, input: string) {
  await requirePermission(client, org, "sales.read");
  const term = input
    .trim()
    .slice(0, 100)
    .replace(/[%_\\]/g, "");
  if (term.length < 2) return [];
  const sources = [
    { table: "crm_companies", field: "name", label: "Yritykset", columns: "id,name" },
    { table: "crm_contacts", field: "name", label: "Kontaktit", columns: "id,name,company_id" },
    { table: "sales_tasks", field: "title", label: "Myyntitehtävät", columns: "id,title,prospect_id" },
    { table: "commercial_offers", field: "title", label: "Tarjoukset", columns: "id,title,company_id" },
  ];
  return Promise.all(
    sources.map(async (source) => {
      const result = await client
        .from(source.table)
        .select(source.columns)
        .eq("organization_id", org)
        .ilike(source.field, `%${term}%`)
        .order("id")
        .limit(20);
      if (result.error) return { label: source.label, available: false, rows: [] };
      const rows = z
        .array(
          z.object({
            id: z.uuid(),
            name: z.string().optional(),
            title: z.string().optional(),
            company_id: z.uuid().optional(),
            prospect_id: z.uuid().optional(),
          }),
        )
        .safeParse(result.data);
      if (!rows.success) return { label: source.label, available: false, rows: [] };
      return {
        label: source.label,
        available: true,
        rows: rows.data.map((row) => {
          let href = `/workspace/crm/company?id=${row.company_id ?? row.id}`;
          if (row.prospect_id) href = `/workspace/crm/revenue?id=${row.prospect_id}`;
          if (source.table === "commercial_offers") href = `/workspace/commercial/offers#offer-${row.id}`;
          return { id: row.id, label: row.name ?? row.title ?? "Tietue", href };
        }),
      };
    }),
  );
}

// Unavailable is not zero; partial sums are labelled by their known record count.
export function opportunitySummary(rows: z.infer<typeof opportunityRow>[] | null) {
  if (rows === null) return { totalCents: null, missingValues: 0 };
  const known = rows.filter((row) => row.estimated_monthly_value_cents !== null);
  return {
    totalCents:
      rows.length > 0 && known.length === 0
        ? null
        : known.reduce((sum, row) => sum + (row.estimated_monthly_value_cents ?? 0), 0),
    missingValues: rows.length - known.length,
  };
}
