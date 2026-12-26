import Link from "next/link";
import { redirect } from "next/navigation";

import { TableRegion } from "@/components/ghoulhouse/patterns";
import { requirePermission } from "@/lib/auth/authorization.server";
import { hrSections } from "@/lib/hr/registry";
import { workspaceContext } from "@/lib/workspace/server";

import { ShiftCalendar } from "./calendar";
export default async function HRPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const current = hrSections.find(([id]) => id === section);
  if (!current) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  if (
    !(await requirePermission(context.client, context.active.id, "hr.read").then(
      () => true,
      () => false,
    ))
  )
    redirect("/403");
  const unavailable = <p role="status">Ei saatavilla. Valtuutettua henkilöstötietolähdettä ei ole kytketty.</p>;
  const fields =
    section === "employees"
      ? ["Nimi", "Tehtävä", "Työsuhteen tila", "Vastuuhenkilö"]
      : section === "contracts"
        ? ["Työntekijä", "Sopimusversio", "Alku", "Päättyminen", "Tila"]
        : section === "time"
          ? ["Työntekijä", "Ajanjakso", "Kirjatut tunnit", "Hyväksyntä"]
          : section === "goals"
            ? ["Työntekijä", "Tavoite", "Ajanjakso", "Toteuma"]
            : section === "documents"
              ? ["Dokumentti", "Luokitus", "Käyttöoikeus"]
              : ["Ohjelma", "Vastuuhenkilö", "Eteneminen", "Hyväksyntä"];
  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{current[1]}</h1>
      <nav aria-label="Henkilöstö" className="flex flex-wrap gap-3">
        {hrSections.map(([id, label]) => (
          <Link
            key={id}
            aria-current={section === id ? "page" : undefined}
            className="inline-flex min-h-11 items-center underline"
            href={`/workspace/hr/${id}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {section === "overview" ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {["Työntekijät", "Työtunnit", "Perehdytyksessä", "Päättyvät sopimukset"].map((x) => (
            <dl key={x} className="rounded border p-4">
              <dt>{x}</dt>
              <dd>Ei saatavilla</dd>
            </dl>
          ))}
        </div>
      ) : section === "shifts" ? (
        <ShiftCalendar />
      ) : section === "employee" ? (
        <div className="grid gap-3">
          {["Yleiset henkilöstötiedot", "Työsuhdetiedot", "Luottamukselliset dokumentit"].map((x) => (
            <section key={x} className="rounded border p-4">
              <h2 className="font-semibold">{x}</h2>
              {unavailable}
            </section>
          ))}
        </div>
      ) : (
        <>
          <TableRegion label={current[1]}>
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {fields.map((x) => (
                    <th key={x} scope="col" className="p-3 text-left">
                      {x}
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
