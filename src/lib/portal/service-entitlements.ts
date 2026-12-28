import "server-only";
import { notFound } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import { requireCustomerAccess } from "./customer-access";

export type PortalService = "digital_launch" | "social_media";

export async function listPortalServices(): Promise<PortalService[]> {
  const access = await requireCustomerAccess();
  const client = await createClient();
  const { data, error } = await client
    .from("customer_portal_service_entitlements")
    .select("service_code")
    .eq("organization_id", access.organization_id)
    .eq("company_id", access.company_id)
    .eq("status", "active")
    .is("revoked_at", null);
  if (error || !data) notFound();
  return data
    .map((row) => row.service_code)
    .filter((code): code is PortalService => code === "digital_launch" || code === "social_media");
}

export async function requirePortalService(service: PortalService) {
  if (!(await listPortalServices()).includes(service)) notFound();
}
