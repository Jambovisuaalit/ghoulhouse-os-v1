import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export const ACCOUNT_PAGE_SIZE = 25;
const timestamp = z.string().refine((value) => Number.isFinite(Date.parse(value)));
const task = z.object({ id: z.uuid(), title: z.string(), due_at: timestamp.nullable(), owner: z.string().nullable() });
const service = z.object({
  name: z.string(),
  description: z.string().nullable(),
  unit: z.string(),
  quantity: z.number().int().positive(),
});
const account = z.object({
  id: z.uuid(),
  name: z.string(),
  business_id: z.string(),
  owner: z.string().nullable(),
  owner_assigned: z.boolean(),
  crm_next_action: z.string().nullable(),
  contracts: z
    .array(z.object({ id: z.uuid(), activated_recorded_at: timestamp, services: z.array(service).min(1) }))
    .min(1),
  task_count: z.number().int().nonnegative(),
  tasks: z.array(task).max(20),
});
const accountPage = z.object({ count: z.number().int().nonnegative(), rows: z.array(account).max(ACCOUNT_PAGE_SIZE) });
export type ActiveAccountPage = z.infer<typeof accountPage> & { page: number; pages: number };

export async function loadActiveAccounts(
  client: SupabaseClient,
  organization: string,
  requestedPage: number,
): Promise<ActiveAccountPage> {
  const page = Math.max(0, Math.min(100000, Number.isSafeInteger(requestedPage) ? requestedPage : 0));
  const read = async (index: number) => {
    const result = await client.rpc("gh_active_accounts", { p_org: organization, p_page: index });
    if (result.error) throw new Error("Active accounts unavailable");
    const parsed = accountPage.parse(result.data);
    if (
      parsed.rows.length !== Math.max(0, Math.min(ACCOUNT_PAGE_SIZE, parsed.count - index * ACCOUNT_PAGE_SIZE)) ||
      new Set(parsed.rows.map((row) => row.id)).size !== parsed.rows.length ||
      parsed.rows.some((row) => row.tasks.length !== Math.min(row.task_count, 20))
    )
      throw new Error("Incomplete accounts response");
    return parsed;
  };
  let data = await read(page);
  const pages = Math.max(1, Math.ceil(data.count / ACCOUNT_PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  if (current !== page) data = await read(current);
  return { ...data, page: current, pages: Math.max(1, Math.ceil(data.count / ACCOUNT_PAGE_SIZE)) };
}
