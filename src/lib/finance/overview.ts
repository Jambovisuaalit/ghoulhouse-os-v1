import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const cents = z.number().int().refine(Number.isSafeInteger);
const count = z.number().int().nonnegative();
const timestamp = z.string().refine((value) => Number.isFinite(Date.parse(value)));
export const financeOverviewSchema = z.object({
  period_start: timestamp,
  period_end: timestamp,
  offers: z.object({ count, net_cents: cents, approved_count: count }),
  contracts: z.object({ signed_count: count, signed_net_cents: cents, accepted_unsigned_count: count }),
  stripe: z
    .object({
      captured_at: timestamp,
      excluded_currency_count: count,
      billed_count: count,
      billed_gross_cents: cents,
      billed_net_cents: cents.nullable(),
      paid_count: count,
      paid_cents: cents,
      open_count: count,
      open_cents: cents,
      uncollectible_count: count,
      uncollectible_cents: cents,
    })
    .nullable(),
});
export type FinanceOverview = z.infer<typeof financeOverviewSchema>;
export async function loadFinanceOverview(client: SupabaseClient, org: string, period: string) {
  const result = await client.rpc("gh_finance_overview", { p_org: org, p_period: period });
  if (result.error) throw new Error("Finance summary unavailable");
  return financeOverviewSchema.parse(result.data);
}
