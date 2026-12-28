import "server-only";

import { createClient } from "@/lib/supabase/server";

import { requireCustomerAccess } from "./customer-access";
import { portalResourceHref } from "./resource-links";
import { type PortalService, requirePortalService } from "./service-entitlements";

export type PortalResource = { id: string; title: string; published_at: string; href: string | null };
export type PortalProject = {
  id: string;
  title: string;
  project_code: string;
  published_at: string;
  sections: { key: string; label: string; items: PortalResource[] | null }[];
};

const sections = {
  deliverables: "Toimitukset",
  documents: "Asiakirjat",
  leads: "Tarjouspyynnöt",
  content: "Sisällöt",
  approvals: "Hyväksynnät",
  invoices: "Laskut",
} as const;
export async function loadPortalProjects(service: PortalService): Promise<PortalProject[] | null> {
  const access = await requireCustomerAccess();
  await requirePortalService(service);
  const client = await createClient();
  const scope = (table: string) =>
    client
      .from(table)
      .select(
        table === "customer_portal_projects"
          ? "id,title,project_code,published_at"
          : "id,title,project_id,published_at,source_system,source_id",
      )
      .eq("organization_id", access.organization_id)
      .eq("company_id", access.company_id)
      .eq("service_code", service)
      .not("published_at", "is", null)
      .lte("published_at", new Date().toISOString());
  const result = await scope("customer_portal_projects");
  if (result.error) return null;
  const projects = (result.data ?? []) as unknown as Omit<PortalProject, "sections">[];
  return Promise.all(
    projects.map(async (project) => ({
      ...project,
      sections: await Promise.all(
        Object.entries(sections)
          .filter(([key]) => (service === "digital_launch" ? key !== "content" : key !== "leads"))
          .map(async ([key, label]) => {
            const result = await scope(`customer_portal_${key}`).eq("project_id", project.id).order("title");
            return {
              key,
              label,
              items: result.error
                ? null
                : (
                    (result.data ?? []) as unknown as {
                      id: string;
                      title: string;
                      published_at: string;
                      source_system: string;
                      source_id: string;
                    }[]
                  ).map((item) => ({
                    id: item.id,
                    title: item.title,
                    published_at: item.published_at,
                    href: portalResourceHref(item.source_system, item.source_id),
                  })),
            };
          }),
      ),
    })),
  );
}
