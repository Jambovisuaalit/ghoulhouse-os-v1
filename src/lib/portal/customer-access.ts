import "server-only";

import { notFound } from "next/navigation";

import { verifiedPasswordUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type CustomerAccess = {
  id: string;
  organization_id: string;
  company_id: string;
  user_id: string;
};

export async function resolveCustomerAccess(): Promise<CustomerAccess | null> {
  try {
    const client = await createClient();
    const user = await verifiedPasswordUser(client);
    if (!user || !user.email) return null;
    const { data, error } = await client
      .from("customer_portal_access")
      .select("id, organization_id, company_id, user_id")
      .eq("user_id", user.id)
      .eq("invited_email", user.email.trim().toLowerCase())
      .eq("status", "active")
      .is("revoked_at", null)
      .limit(2);
    if (error || !data || data.length !== 1) return null;
    const access = data[0];
    if (access.user_id !== user.id) return null;
    return access as CustomerAccess;
  } catch {
    return null;
  }
}

// Call on every protected page and server mutation; layout alone is insufficient.
export async function requireCustomerAccess(): Promise<CustomerAccess> {
  const access = await resolveCustomerAccess();
  if (!access) notFound();
  return access;
}
