import Link from "next/link";
import { redirect } from "next/navigation";

import { TableRegion } from "@/components/ghoulhouse/patterns";
import { requirePermission } from "@/lib/auth/authorization.server";
import { companyColumns, contactColumns, crmSections } from "@/lib/crm/registry";
import { workspaceContext } from "@/lib/workspace/server";

export default async function CrmPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const current = crmSections.find(([id]) => id === section);
  if (!current) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active.id;
  const read = await requirePermission(context.client, org, "sales.read").then(
    () => true,
    () => false,
  );
  if (!read) redirect("/403");
  const create = await requirePermission(context.client, org, "sales.create").then(
    () => true,
    () => false,
  );
  if ((section === "create" || section === "import") && !create) redirect("/403");
  const unavailable = (
    <p role="status" className="rounded-lg border p-5">
      Ei saatavilla. CRM-tietolähdettä ei ole kytketty.
    </p>
  );
  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{current[1]}</h1>
      <nav aria-label="CRM" className="flex flex-wrap gap-3">
        {crmSections
          .filter(([id]) => create || (id !== "create" && id !== "import"))
          .map(([id, label]) => (
            <Link
              key={id}
              aria-current={section === id ? "page" : undefined}
              className="inline-flex min-h-11 items-center underline"
              href={`/workspace/crm/${id}`}
            >
              {label}
            </Link>
          ))}
      </nav>
      {section === "overview" ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[
            "Yrityksiä rekisterissä",
            "ICP-kriteerit täyttävät",
            "Kontaktointivalmiit",
            "Yhteyshenkilöt",
            "Tutkimusta odottavat",
            "Duplikaattiepäilyt",
          ].map((label) => (
            <dl key={label} className="rounded-lg border p-4">
              <dt>{label}</dt>
              <dd className="mt-2 font-semibold">Ei saatavilla</dd>
            </dl>
          ))}
        </div>
      ) : section === "companies" || section === "contacts" ? (
        <>
          <TableRegion label="Rekisteri">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {(section === "companies" ? companyColumns : contactColumns).map((label) => (
                    <th key={label} scope="col" className="px-3 py-3 text-left">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
            </table>
          </TableRegion>
          {unavailable}
        </>
      ) : section === "create" ? (
        <>
          <fieldset disabled className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
            <legend>Yrityksen perustiedot</legend>
            {["Virallinen nimi", "Y-tunnus", "Kunta", "Toimiala", "Verkkosivusto", "Vastuuhenkilö"].map((label) => (
              <label key={label} className="block">
                {label}
                <input className="block min-h-11 w-full rounded border px-3" />
              </label>
            ))}
            <button type="button" disabled className="min-h-11 rounded border">
              Tallenna
            </button>
          </fieldset>
          <p role="status">Odottaa käyttöönottoa: tunnistus ja tallennus.</p>
        </>
      ) : section === "import" ? (
        <>
          <h2 className="font-semibold">Tuontiprosessi</h2>
          <ol className="list-decimal space-y-2 pl-6">
            {[
              "Valitse CSV",
              "Kohdista sarakkeet",
              "Validoi tiedot",
              "Tarkista duplikaatit",
              "Hyväksy tuonti",
              "Tarkista tuontiraportti",
            ].map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p role="status">Odottaa käyttöönottoa. Tiedostoja ei vastaanoteta.</p>
        </>
      ) : (
        <>
          <h2 className="font-semibold">Tunnistusristiriidat</h2>
          {unavailable}
          <p>Yhdistäminen odottaa hyväksyttyä tunnistuslogiikkaa.</p>
        </>
      )}
    </section>
  );
}
