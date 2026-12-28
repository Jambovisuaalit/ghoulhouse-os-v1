import "server-only";

import { createClient } from "@/lib/supabase/server";

import { requireCustomerAccess } from "./customer-access";
import { type PortalService, requirePortalService } from "./service-entitlements";

const sections = {
  deliverables: "Toimitukset",
  documents: "Asiakirjat",
  leads: "Tarjouspyynnöt",
  content: "Sisällöt",
  approvals: "Hyväksynnät",
  invoices: "Laskut",
} as const;
export async function loadPortalProjects(service: PortalService) {
  const access = await requireCustomerAccess();
  await requirePortalService(service);
  const client = await createClient();
  const scope = (table: string) =>
    client
      .from(table)
      .select(table === "customer_portal_projects" ? "id,title,project_code" : "id,title,project_id")
      .eq("organization_id", access.organization_id)
      .eq("company_id", access.company_id)
      .eq("service_code", service)
      .not("published_at", "is", null)
      .lte("published_at", new Date().toISOString());
  const result = await scope("customer_portal_projects");
  if (result.error) return null;
  const projects = (result.data ?? []) as unknown as { id: string; title: string; project_code: string }[];
  return Promise.all(
    projects.map(async (project) => ({
      ...project,
      sections: await Promise.all(
        Object.entries(sections)
          .filter(([key]) => (service === "digital_launch" ? key !== "content" : key !== "leads"))
          .map(async ([key, label]) => {
            const result = await scope("customer_portal_" + key)
              .eq("project_id", project.id)
              .order("title");
            return {
              key,
              label,
              items: result.error ? null : ((result.data ?? []) as unknown as { id: string; title: string }[]),
            };
          }),
      ),
    })),
  );
}
