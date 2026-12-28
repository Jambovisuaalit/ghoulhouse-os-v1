import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { loadActiveAccounts } from "@/lib/accounts/active-accounts";

import { companyRow, postRow, strategyRow } from "./planning";

async function checked<T extends { id: string }>(
  result: { data: unknown; error: unknown; count: number | null },
  schema: z.ZodType<T>,
  limit: number,
) {
  if (result.error || result.count === null || !Number.isSafeInteger(result.count) || result.count < 0)
    throw new Error("Source unavailable");
  const rows = z.array(schema).parse(result.data);
  if (rows.length !== Math.min(limit, result.count) || new Set(rows.map((x) => x.id)).size !== rows.length)
    throw new Error("Source incomplete");
  return { rows, count: result.count };
}
export async function loadContentWorkspace(client: SupabaseClient, org: string) {
  const [companyData, strategyData, postData, accountData] = await Promise.all([
    client
      .from("crm_companies")
      .select("id,name,status", { count: "exact" })
      .eq("organization_id", org)
      .order("name")
      .order("id")
      .limit(1000),
    client
      .from("content_strategies")
      .select("*", { count: "exact" })
      .eq("organization_id", org)
      .order("company_id")
      .limit(1000),
    client
      .from("content_posts")
      .select("*", { count: "exact" })
      .eq("organization_id", org)
      .order("scheduled_on", { nullsFirst: false })
      .order("scheduled_time")
      .order("id")
      .limit(1000),
    loadActiveAccounts(client, org, 0).catch(() => null),
  ]);
  const [companies, strategies, posts] = await Promise.all([
    checked(companyData, companyRow, 1000),
    checked(strategyData, strategyRow, 1000),
    checked(postData, postRow, 1000),
  ]);
  if (strategies.rows.some((x) => x.organization_id !== org) || posts.rows.some((x) => x.organization_id !== org))
    throw new Error("Scope mismatch");
  const ids = new Set(companies.rows.map((c) => c.id));
  if (
    companies.count !== companies.rows.length ||
    strategies.rows.some((x) => !ids.has(x.company_id)) ||
    posts.rows.some((x) => !ids.has(x.company_id))
  )
    throw new Error("Company identity incomplete");
  return {
    companies: companies.rows,
    strategies: strategies.rows,
    posts: posts.rows,
    postCount: posts.count,
    strategiesCount: strategies.count,
    activeCount: accountData?.count ?? null,
  };
}
