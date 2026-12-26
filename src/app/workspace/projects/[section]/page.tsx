import Link from "next/link";
import { redirect } from "next/navigation";

import { TableRegion } from "@/components/ghoulhouse/patterns";
import { requirePermission } from "@/lib/auth/authorization.server";
import { projectFields, projectSections, proposedTaskStages, taskFields } from "@/lib/projects/registry";
import { workspaceContext } from "@/lib/workspace/server";

export default async function ProjectsPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const current = projectSections.find(([id]) => id === section);
  if (!current) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active.id;
  if (
    !(await requirePermission(context.client, org, "production.read").then(
      () => true,
      () => false,
    ))
  )
    redirect("/403");
  const create = await requirePermission(context.client, org, "production.create").then(
    () => true,
    () => false,
  );
  if (section === "create" && !create) redirect("/403");
  const unavailable = (
    <p role="status" className="rounded border p-4">
      Ei saatavilla. Projektitietolähdettä ei ole kytketty.
    </p>
  );
  const columns =
    section === "list"
      ? projectFields
      : section === "tasks"
        ? taskFields
        : section === "timeline"
          ? ["Tehtävä", "Alku", "Loppu", "Riippuvuudet"]
          : section === "milestones"
            ? ["Välitavoite", "Määräaika", "Hyväksyjä", "Tila"]
            : section === "deliveries"
              ? ["Toimitus", "Määräaika", "Vastuuhenkilö", "Tila"]
              : section === "materials"
                ? ["Materiaali", "Versio", "Tila"]
                : ["Aika", "Tapahtuma", "Tekijä"];
  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{current[1]}</h1>
      <nav aria-label="Projektinhallinta" className="flex flex-wrap gap-3">
        {projectSections
          .filter(([id]) => id !== "create" || create)
          .map(([id, label]) => (
            <Link
              key={id}
              aria-current={section === id ? "page" : undefined}
              className="inline-flex min-h-11 items-center underline"
              href={`/workspace/projects/${id}`}
            >
              {label}
            </Link>
          ))}
      </nav>
      {section === "overview" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              "Aktiiviset projektit",
              "Myöhässä olevat tehtävät",
              "Estyneet riippuvuudet",
              "Hyväksyntää odottavat välitavoitteet",
            ].map((label) => (
              <dl key={label} className="rounded-lg border p-4">
                <dt>{label}</dt>
                <dd className="mt-2 font-semibold">Ei saatavilla</dd>
              </dl>
            ))}
          </div>
          {["Myöhässä olevat tehtävät", "Estyneet riippuvuudet"].map((label) => (
            <section key={label} className="rounded-lg border p-4">
              <h2 className="font-semibold">{label}</h2>
              {unavailable}
            </section>
          ))}
        </>
      ) : section === "kanban" ? (
        <>
          <p>Ehdotetut vaiheet. Tilasiirrot odottavat hyväksyttyä prosessia.</p>
          <TableRegion label="Tehtävätaulu" layout="board">
            {proposedTaskStages.map((stage) => (
              <section key={stage} className="w-56 shrink-0 rounded-lg border p-3">
                <h2 className="font-semibold">{stage}</h2>
                <p>Ei saatavilla</p>
              </section>
            ))}
          </TableRegion>
        </>
      ) : section === "create" ? (
        <>
          <fieldset disabled className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
            <legend>Projektin perustiedot</legend>
            {["Projektin nimi", "Asiakas", "Laajuus", "Vastuuhenkilö"].map((label) => (
              <label key={label}>
                {label}
                <input className="block min-h-11 w-full rounded border" />
              </label>
            ))}
            {["Aloitus", "Määräaika"].map((label) => (
              <label key={label}>
                {label}
                <input type="date" className="block min-h-11 w-full rounded border" />
              </label>
            ))}
            <button type="button" disabled className="min-h-11 rounded border">
              Tallenna
            </button>
          </fieldset>
          <p role="status">Tallennus odottaa hyväksyttyä projektitietomallia.</p>
        </>
      ) : (
        <>
          <TableRegion label={current[1]}>
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {columns.map((label) => (
                    <th key={label} scope="col" className="p-3 text-left">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
            </table>
          </TableRegion>
          {unavailable}
        </>
      )}
    </section>
  );
}
