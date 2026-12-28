import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { businessIdSchema, idSchema, statuses } from "./production";

export const COMPANY_PAGE_SIZE = 50;
const registryFields = "id,business_id,name,municipality,industry,status,assigned_to,updated_at";
const registryRow = z.object({
  id: idSchema,
  business_id: z.string(),
  name: z.string(),
  municipality: z.string(),
  industry: z.enum(["remodeling", "other", "unknown"]),
  status: z.enum(statuses),
  assigned_to: idSchema.nullable(),
  updated_at: z.string().refine((value) => Number.isFinite(Date.parse(value))),
});
const ownerLabel = z.object({ company_id: idSchema, display_name: z.string() });
export type RegistryCompany = z.infer<typeof registryRow> & { ownerName: string | null; contactReady: boolean | null };
export type RegistryFilter = { page: number; term: string; state?: (typeof statuses)[number] };

export function registryPage(page: number, count: number) {
  const pages = Math.max(1, Math.ceil(count / COMPANY_PAGE_SIZE));
  const current = Math.max(0, Math.min(Number.isFinite(page) ? Math.floor(page) : 0, pages - 1));
  const from = current * COMPANY_PAGE_SIZE;
  return { page: current, pages, from, to: from + COMPANY_PAGE_SIZE - 1 };
}

// Called only by the authenticated server route. RLS and the selected tenant
// govern both totals and rows; there is no privileged or cross-tenant client.
export async function loadCompanyRegistry(client: SupabaseClient, organization: string, filter: RegistryFilter) {
  const term = filter.term.trim().slice(0, 100);
  const filtered = () => {
    let query = client
      .from("crm_companies")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organization);
    if (filter.state) query = query.eq("status", filter.state);
    if (term) {
      const businessId = businessIdSchema.safeParse(term);
      query = /^\d[\d-]*$/.test(term)
        ? query.ilike("business_id", `${businessId.success ? businessId.data : term}%`)
        : query.ilike("name", `%${term.replace(/[%_\\*]/g, "")}%`);
    }
    return query;
  };
  const [whole, matches] = await Promise.all([
    client.from("crm_companies").select("id", { count: "exact", head: true }).eq("organization_id", organization),
    filtered(),
  ]);
  if (whole.error || matches.error || whole.count === null || matches.count === null)
    throw new Error("Registry unavailable");
  const paging = registryPage(filter.page, matches.count);
  let request = client.from("crm_companies").select(registryFields).eq("organization_id", organization);
  if (filter.state) request = request.eq("status", filter.state);
  if (term) {
    const businessId = businessIdSchema.safeParse(term);
    request = /^\d[\d-]*$/.test(term)
      ? request.ilike("business_id", `${businessId.success ? businessId.data : term}%`)
      : request.ilike("name", `%${term.replace(/[%_\\*]/g, "")}%`);
  }
  const records =
    matches.count === 0
      ? []
      : await request
          .order("name")
          .order("id")
          .range(paging.from, paging.to)
          .then((result) => {
            if (result.error) throw new Error("Registry unavailable");
            return z.array(registryRow).parse(result.data);
          });
  const assigned = records.filter((row) => row.assigned_to !== null).map((row) => row.id);
  const { names, available: ownersAvailable } = await loadCompanyOwnerLabels(client, organization, assigned);
  const okIds = records.filter((row) => row.status === "OK").map((row) => row.id);
  const readyResult = okIds.length
    ? await client.from("crm_contactable_companies").select("id").eq("organization_id", organization).in("id", okIds)
    : null;
  const readyParsed = z.array(z.object({ id: idSchema })).safeParse(readyResult?.data ?? []);
  const ready = readyResult?.error || !readyParsed.success ? null : new Set(readyParsed.data.map((row) => row.id));
  const companies: RegistryCompany[] = records.map((row) => ({
    ...row,
    ownerName: names.get(row.id) ?? null,
    contactReady: row.status !== "OK" ? false : ready === null ? null : ready.has(row.id),
  }));
  return { companies, count: matches.count, total: whole.count, ownersAvailable, ...paging };
}

// Only the names of assigned companies on the current page or company card.
export async function loadCompanyOwnerLabels(client: SupabaseClient, organization: string, companyIds: string[]) {
  const names = new Map<string, string>();
  if (!companyIds.length) return { names, available: true };
  if (companyIds.length > COMPANY_PAGE_SIZE) throw new Error("Owner lookup too large");
  const result = await client.rpc("gh_crm_company_owner_labels", { p_org: organization, p_company_ids: companyIds });
  const parsed = z.array(ownerLabel).safeParse(result.data);
  if (result.error || !parsed.success) return { names, available: false };
  for (const owner of parsed.data)
    if (companyIds.includes(owner.company_id)) names.set(owner.company_id, owner.display_name);
  return { names, available: names.size === new Set(companyIds).size };
}
