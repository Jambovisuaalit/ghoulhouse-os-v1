import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/ghoulhouse/patterns";
import { requirePermission } from "@/lib/auth/authorization.server";
import { loadFinanceOverview } from "@/lib/finance/overview";
import { financePeriods, financeSections, invoiceFields } from "@/lib/finance/registry";
import { workspaceContext } from "@/lib/workspace/server";

import { FinanceOverviewPanel } from "../_components/finance-overview";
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
  const financeAllowed = await requirePermission(context.client, context.active.id, "finance.read").then(
    () => true,
    () => false,
  );
  const managementAllowed =
    section === "overview" &&
    (await requirePermission(context.client, context.active.id, "management.read").then(
      () => true,
      () => false,
    ));
  if (!financeAllowed && !managementAllowed) redirect("/403");
  const query = await searchParams;
  const period = financePeriods.find(([id]) => id === query.period)?.[0] ?? "month";
  const overview =
    section === "overview"
      ? await loadFinanceOverview(context.client, context.active.id, period).catch(() => null)
      : null;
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
      <PageHeader title={current[1]} />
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
      {section !== "overview" && source}
      {section === "overview" ? (
        <FinanceOverviewPanel data={overview} />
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
          <section className="overflow-x-auto" aria-label={current[1]}>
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
          </section>
          {unavailable}
          {section === "commissions" && <p>Provisiolaskenta ei ole käytössä. Hyväksytty sääntöversio vaaditaan.</p>}
          {section === "budget" && <p>Budjettitiedot erotetaan toteutuneista tapahtumista.</p>}
        </>
      )}
    </section>
  );
}
