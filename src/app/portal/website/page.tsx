import { CustomerLayout } from "@/components/portal/customer-layout";
import { ServiceGuides } from "@/components/portal/service-guides";
import { portalLocale } from "@/lib/portal/guide-content";
import { loadPortalProjects } from "@/lib/portal/project-data";
export const dynamic = "force-dynamic";
export default async function ServicePage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const locale = portalLocale((await searchParams).lang);
  const projects = await loadPortalProjects("digital_launch");
  return (
    <CustomerLayout>
      <div className="space-y-5">
        <h1 className="text-2xl font-bold">Digital Launch</h1>
        <ServiceGuides services={["digital_launch"]} locale={locale} details />
        {projects === null ? (
          <p>Projektitietojen lataaminen epäonnistui.</p>
        ) : projects.length === 0 ? (
          <p>Julkaistuja projektitietoja ei vielä ole.</p>
        ) : (
          projects.map((project) => (
            <section key={project.id} className="space-y-4">
              <h2 className="text-xl font-semibold">{project.title}</h2>
              <p className="text-sm">{project.project_code}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {project.sections.map((section) => (
                  <section key={section.key} className="rounded-lg border border-[#E6DFD5] p-4">
                    <h3 className="font-semibold">{section.label}</h3>
                    {section.items === null ? (
                      <p>Tietojen lataaminen epäonnistui.</p>
                    ) : section.items.length === 0 ? (
                      <p>Ei julkaistuja tietoja.</p>
                    ) : (
                      <ul className="mt-2 space-y-2">
                        {section.items.map((item) => (
                          <li key={item.id}>{item.title}</li>
                        ))}
                      </ul>
                    )}
                  </section>
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </CustomerLayout>
  );
}
