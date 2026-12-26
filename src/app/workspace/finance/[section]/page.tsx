import Link from "next/link";
import { redirect } from "next/navigation";

import { TableRegion } from "@/components/ghoulhouse/patterns";
import { requirePermission } from "@/lib/auth/authorization.server";
import { financeMetrics, financePeriods, financeSections, invoiceFields } from "@/lib/finance/registry";
import { workspaceContext } from "@/lib/workspace/server";
export default async function FinancePage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ period?: string }>;
}) {
  const { section } = await params;
  const current = financeSections.find(([id]) => id === section);
  if (!current) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  if (
    !(await requirePermission(context.client, context.active.id, "finance.read").then(
      () => true,
      () => false,
    ))
  )
    redirect("/403");
  const query = await searchParams;
  const period = financePeriods.find(([id]) => id === query.period)?.[0] ?? "month";
  const source = (
    <p className="text-sm">Suunniteltu lähde: Netvisor. Toteutunut tietolähde ja viimeisin päivitys: Ei saatavilla.</p>
  );
  const unavailable = (
    <p role="status" className="rounded border p-4">
      Ei saatavilla. Varmennettua taloustietolähdettä ei ole kytketty.
    </p>
  );
  const columns =
    section === "payments"
      ? ["Tapahtumatunniste", "Maksupäivä", "Lasku", "Summa", "Varmennustila"]
      : section === "expenses"
        ? ["Tosite", "Päivä", "Toimittaja", "Kululuokka", "Summa"]
        : section === "commissions"
          ? ["Myyjä", "Kauppa", "Sääntöversio", "Laskentaperuste", "Hyväksyntä", "Maksutila"]
          : section === "profitability"
            ? ["Asiakas", "Projekti", "Liikevaihto", "Välittömät kulut", "Myyntikate"]
            : section === "budget"
              ? ["Ajanjakso", "Kululuokka", "Budjetti", "Toteuma", "Poikkeama"]
              : invoiceFields;
  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{current[1]}</h1>
      <nav aria-label="Talous" className="flex flex-wrap gap-3">
        {financeSections.map(([id, label]) => (
          <Link
            key={id}
            aria-current={section === id ? "page" : undefined}
            className="inline-flex min-h-11 items-center underline"
            href={`/workspace/finance/${id}?period=${period}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      <nav aria-label="Ajanjakso" className="flex flex-wrap gap-2">
        {financePeriods.map(([id, label]) => (
          <Link
            key={id}
            aria-current={period === id ? "true" : undefined}
            className="inline-flex min-h-11 items-center rounded border px-3"
            href={`/workspace/finance/${section}?period=${id}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {source}
      {section === "overview" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {financeMetrics.map((label) => (
              <dl key={label} className="rounded-lg border p-4">
                <dt>{label}</dt>
                <dd className="font-semibold">Ei saatavilla</dd>
                <dd>{source}</dd>
              </dl>
            ))}
          </div>
          <section className="rounded-lg border p-4">
            <h2 className="font-semibold">Kassavirran kehitys</h2>
            {unavailable}
          </section>
        </>
      ) : section === "netvisor" ? (
        <>
          <dl className="grid gap-3 sm:grid-cols-2">
            {[
              "Yhteyden tila",
              "Viimeisin onnistunut synkronointi",
              "Viimeisin yritys",
              "Täsmäytyksen tila",
              "Virheet",
            ].map((label) => (
              <div key={label} className="rounded border p-3">
                <dt>{label}</dt>
                <dd>Ei varmennettu</dd>
              </div>
            ))}
          </dl>
          <p>Netvisor säilyy kirjanpitojärjestelmänä.</p>
          <button disabled type="button" className="min-h-11 rounded border px-3">
            Synkronoi
          </button>
        </>
      ) : section === "invoice" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {invoiceFields.map((label) => (
            <dl key={label} className="rounded border p-3">
              <dt>{label}</dt>
              <dd>Ei saatavilla</dd>
            </dl>
          ))}
        </div>
      ) : (
        <>
          <TableRegion label={current[1]}>
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {[...columns, "Lähdejärjestelmä", "Päivitetty"].map((label) => (
                    <th key={label} scope="col" className="p-3 text-left">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
            </table>
          </TableRegion>
          {unavailable}
          {section === "commissions" && <p>Provisiolaskenta ei ole käytössä. Hyväksytty sääntöversio vaaditaan.</p>}
          {section === "budget" && <p>Budjettitiedot erotetaan toteutuneista tapahtumista.</p>}
        </>
      )}
    </section>
  );
}
