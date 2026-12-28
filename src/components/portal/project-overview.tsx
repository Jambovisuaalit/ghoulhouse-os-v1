import Link from "next/link";

import { type PortalLocale, portalCopy, portalPath } from "@/lib/portal/guide-content";
import type { PortalProject } from "@/lib/portal/project-data";
import type { PortalService } from "@/lib/portal/service-entitlements";

export function ProjectOverview({
  groups,
  locale,
}: {
  groups: { service: PortalService; projects: PortalProject[] | null }[];
  locale: PortalLocale;
}) {
  const fi = locale === "fi";
  const c = portalCopy(locale);
  if (!groups.length) return <p role="status">{c.noServices}</p>;
  return (
    <div className="grid gap-4 xl:grid-cols-2" data-testid="customer-services">
      {groups.map(({ service, projects }) => {
        const guide = c.guide[service];
        return (
          <section
            key={service}
            data-testid={`service-${service}`}
            className="border-border bg-card text-card-foreground min-w-0 rounded-xl border p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="text-lg font-bold">{guide.title}</h2>
              <span className="bg-muted rounded-full px-3 py-1 text-xs font-medium">
                {fi ? "Palveluoikeus aktiivinen" : "Service access active"}
              </span>
            </div>
            <p className="text-muted-foreground mt-2 text-sm">{guide.short}</p>
            <div className="mt-5 space-y-3">
              {projects === null ? (
                <p role="status" className="text-sm">
                  {fi ? "Projektitietojen lataus epäonnistui." : "Unable to load projects."}
                </p>
              ) : !projects.length ? (
                <p className="text-sm">
                  {fi ? "Tietoja julkaistaan myöhemmin." : "Project data will be published later."}
                </p>
              ) : (
                projects.map((project) => {
                  const published = project.sections.flatMap((section) => section.items ?? []);
                  return (
                    <div key={project.id} className="border-border rounded-lg border p-3">
                      <p className="text-muted-foreground text-xs">{project.project_code}</p>
                      <p className="font-semibold">{project.title}</p>
                      <p className="text-muted-foreground mt-1 text-sm">
                        {project.sections.some((section) => section.items === null)
                          ? fi
                            ? "Osa tiedoista ei latautunut."
                            : "Some records could not be loaded."
                          : (fi ? "Julkaistuja tietoja: " : "Published records: ") + published.length}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
            <Link
              className="mt-5 inline-flex min-h-11 items-center rounded-md bg-[#C9282D] px-4 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9282D]"
              href={portalPath(guide.href, locale)}
            >
              {fi ? "Avaa palvelu" : "Open service"}{" "}
              <span aria-hidden="true" className="ml-2">
                ↗
              </span>
            </Link>
          </section>
        );
      })}
    </div>
  );
}
