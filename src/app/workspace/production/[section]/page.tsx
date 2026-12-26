import Link from "next/link";
import { redirect } from "next/navigation";

import { TableRegion } from "@/components/ghoulhouse/patterns";
import { requirePermission } from "@/lib/auth/authorization.server";
import { productionSections, workcardFields } from "@/lib/production/registry";
import { workspaceContext } from "@/lib/workspace/server";

import { ContentCalendar } from "./calendar";
export default async function ProductionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const current = productionSections.find(([id]) => id === section);
  if (!current) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  if (
    !(await requirePermission(context.client, context.active.id, "production.read").then(
      () => true,
      () => false,
    ))
  )
    redirect("/403");
  const unavailable = (
    <p role="status" className="rounded border p-4">
      Ei saatavilla. Tuotantotietolähdettä ei ole kytketty.
    </p>
  );
  const columns =
    section === "capacity"
      ? ["Henkilö", "Käytettävissä oleva kapasiteetti", "Varattu työmäärä", "Vapaa kapasiteetti"]
      : section === "quality"
        ? ["Sisältöversio", "Tarkastaja", "Laatukriteerit", "Tila"]
        : section === "approvals"
          ? ["Sisältöversio", "Asiakas", "Hyväksyjä", "Tila"]
          : section === "publishing"
            ? ["Sisältöversio", "Kanava", "Julkaisupäivä", "Hyväksynnät", "Tila"]
            : section === "history"
              ? ["Asiakas", "Toimitus", "Versio", "Toimitusaika", "Todiste"]
              : ["Asiakas", "Työ", "Vastuuhenkilö", "Prioriteetti", "Määräaika", "Tila"];
  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{current[1]}</h1>
      <nav aria-label="Tuotanto" className="flex flex-wrap gap-3">
        {productionSections.map(([id, label]) => (
          <Link
            key={id}
            aria-current={section === id ? "page" : undefined}
            className="inline-flex min-h-11 items-center underline"
            href={`/workspace/production/${id}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {section === "overview" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {["Työn alla", "Myöhässä", "Hyväksynnässä", "Kapasiteetti"].map((label) => (
              <dl key={label} className="rounded-lg border p-4">
                <dt>{label}</dt>
                <dd className="font-semibold">Ei saatavilla</dd>
              </dl>
            ))}
          </div>
          {["Priorisoitu tuotantojono", "Sisäinen laadunvarmistus", "Asiakashyväksynnät", "Seuraavat julkaisut"].map(
            (label) => (
              <section key={label} className="rounded-lg border p-4">
                <h2 className="font-semibold">{label}</h2>
                {unavailable}
              </section>
            ),
          )}
        </>
      ) : section === "calendar" ? (
        <ContentCalendar />
      ) : section === "workcard" ? (
        <>
          <p>Työkortin rakenne — ei valittua tuotantotietuetta.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {workcardFields.map((label) => (
              <section key={label} className="rounded-lg border p-4">
                <h2 className="font-semibold">{label}</h2>
                <p>Ei saatavilla</p>
              </section>
            ))}
          </div>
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
          {section === "publishing" && (
            <>
              <button type="button" disabled className="min-h-11 rounded border px-3">
                Julkaise
              </button>
              <p>Julkaiseminen odottaa kanavaintegraatiota ja hyväksyntäprosessia.</p>
            </>
          )}
        </>
      )}
    </section>
  );
}
