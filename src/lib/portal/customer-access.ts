import "server-only";

import { createClient } from "@/lib/supabase/server";

export type CustomerAccess = {
  id: string;
  organization_id: string;
  company_id: string;
  user_id: string;
};

export async function resolveCustomerAccess(): Promise<CustomerAccess | null> {
  const client = await createClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user || user.is_anonymous || !user.email_confirmed_at) return null;
  const { data, error } = await client
    .from("customer_portal_access")
    .select("id, organization_id, company_id, user_id")
    .eq("user_id", user.id)
    .eq("status", "active")
    .is("revoked_at", null)
    .limit(2);
  // Multiple company memberships require an explicit, authorized company selector.
  if (error || !data || data.length !== 1) return null;
  const access = data[0];
  if (access.user_id !== user.id) return null;
  return access as CustomerAccess;
}
