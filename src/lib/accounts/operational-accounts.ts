import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const pageSize = 25;
const project = z.object({
  id: z.uuid(),
  service_code: z.string(),
  title: z.string(),
  published_at: z.string().refine((value) => Number.isFinite(Date.parse(value))),
});
const company = z.object({
  id: z.uuid(),
  name: z.string(),
  business_id: z.string().nullable(),
  owner: z.string().nullable(),
  next_action: z.string().nullable(),
  projects: z.array(project).min(1),
});
const pageSchema = z.object({ count: z.number().int().nonnegative(), rows: z.array(company).max(pageSize) });
export type OperationalAccounts = z.infer<typeof pageSchema> & { page: number; pages: number };

// A service relationship is not an activated contract or a verified payment.
export async function loadOperationalAccounts(
  client: SupabaseClient,
  org: string,
  requestedPage: number,
): Promise<OperationalAccounts> {
  const page = Math.max(0, Math.min(100000, Number.isSafeInteger(requestedPage) ? requestedPage : 0));
  const read = async (index: number) => {
    const result = await client.rpc("gh_operational_accounts", { p_org: org, p_page: index });
    if (result.error) throw new Error("Operational accounts unavailable");
    const parsed = pageSchema.parse(result.data);
    if (
      parsed.rows.length !== Math.max(0, Math.min(pageSize, parsed.count - index * pageSize)) ||
      new Set(parsed.rows.map((row) => row.id)).size !== parsed.rows.length
    )
      throw new Error("Incomplete operational accounts response");
    return parsed;
  };
  let data = await read(page);
  const current = Math.min(page, Math.max(0, Math.ceil(data.count / pageSize) - 1));
  if (current !== page) data = await read(current);
  return { ...data, page: current, pages: Math.max(1, Math.ceil(data.count / pageSize)) };
}
