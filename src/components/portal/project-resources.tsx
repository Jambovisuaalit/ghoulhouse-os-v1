import type { PortalLocale } from "@/lib/portal/guide-content";
import type { PortalProject, PortalResource } from "@/lib/portal/project-data";

const displayDate = (value: string, locale: PortalLocale) => {
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? null
    : new Intl.DateTimeFormat(locale === "fi" ? "fi-FI" : "en-GB", {
        dateStyle: "medium",
        timeZone: "Europe/Helsinki",
      }).format(date);
};

export function ResourceList({ items, locale }: { items: PortalResource[] | null; locale: PortalLocale }) {
  const fi = locale === "fi";
  if (items === null)
    return (
      <p role="status" className="text-sm">
        {fi ? "Tietojen lataus epäonnistui. Yritä uudelleen." : "Unable to load records. Try again."}
      </p>
    );
  if (!items.length)
    return (
      <p className="text-muted-foreground text-sm">
        {fi ? "Ei vielä julkaistuja tietoja." : "No published records yet."}
      </p>
    );
  return (
    <ul className="divide-border divide-y">
      {items.map((item) => (
        <li key={item.id} className="flex flex-col gap-1 py-3 last:pb-0">
          <p className="font-medium break-words">{item.title}</p>
          {displayDate(item.published_at, locale) && (
            <p className="text-muted-foreground text-xs">
              {fi ? "Julkaistu" : "Published"} {displayDate(item.published_at, locale)}
            </p>
          )}
          {item.href && (
            <a
              className="border-border focus-visible:outline-primary inline-flex min-h-11 items-center gap-2 self-start rounded-md border px-3 text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2"
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {fi ? "Avaa kohde" : "Open item"} <span aria-hidden="true">↗</span>
              <span className="sr-only">: {item.title}</span>
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
const labels: Record<string, string> = {
  deliverables: "Deliverables",
  documents: "Documents",
  leads: "Enquiries",
  content: "Content",
  approvals: "Approvals",
  invoices: "Invoices",
};
export function ProjectResources({
  projects,
  locale,
  sectionKey,
}: {
  projects: PortalProject[] | null;
  locale: PortalLocale;
  sectionKey?: string;
}) {
  const fi = locale === "fi";
  if (projects === null)
    return <p role="status">{fi ? "Projektitietojen lataaminen epäonnistui." : "Unable to load project data."}</p>;
  if (!projects.length)
    return <p role="status">{fi ? "Julkaistuja projektitietoja ei vielä ole." : "No published projects yet."}</p>;
  return (
    <div className="space-y-5">
      {projects.map((project) => (
        <section
          key={project.id}
          className="border-border bg-card text-card-foreground space-y-4 rounded-xl border p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                {project.project_code}
              </p>
              <h2 className="mt-1 text-xl font-bold">{project.title}</h2>
            </div>
            <span className="border-border rounded-full border px-3 py-1 text-xs font-medium">
              {fi ? "Julkaistu projekti" : "Published project"}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {project.sections
              .filter((section) => !sectionKey || section.key === sectionKey)
              .map((section) => (
                <section key={section.key} className="border-border min-w-0 rounded-lg border p-3 sm:p-4">
                  <h3 className="mb-2 font-semibold">{fi ? section.label : labels[section.key] || section.label}</h3>
                  <ResourceList items={section.items} locale={locale} />
                </section>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
