import { CustomerLayout } from "@/components/portal/customer-layout";
import { ProjectResources } from "@/components/portal/project-resources";
import { ServiceGuides } from "@/components/portal/service-guides";
import { portalLocale } from "@/lib/portal/guide-content";
import { loadPortalProjects } from "@/lib/portal/project-data";
export const dynamic = "force-dynamic";
export default async function ServicePage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const locale = portalLocale((await searchParams).lang);
  const projects = await loadPortalProjects("digital_launch");
  return (
    <CustomerLayout locale={locale} active="/portal/website">
      <div lang={locale} className="space-y-5">
        <h1 className="text-3xl font-bold">Digital Launch</h1>
        <ProjectResources projects={projects} locale={locale} />
        <details className="border-border rounded-lg border p-4">
          <summary className="cursor-pointer font-semibold">
            {locale === "fi" ? "Palvelun käyttöohjeet" : "Service guide"}
          </summary>
          <div className="mt-3">
            <ServiceGuides services={["digital_launch"]} locale={locale} details />
          </div>
        </details>
      </div>
    </CustomerLayout>
  );
}
