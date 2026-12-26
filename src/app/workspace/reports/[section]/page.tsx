import Link from "next/link";
import { redirect } from "next/navigation";

import { requirePermission } from "@/lib/auth/authorization.server";
import { periods, reportMetrics, reports } from "@/lib/reporting/registry";
import { workspaceContext } from "@/lib/workspace/server";
export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ period?: string }>;
}) {
  const { section } = await params;
  const current = reports.find((x) => x[0] === section);
  if (!current) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active.id;
  const allowed = await Promise.all(
    reports.map(async (r) =>
      (await requirePermission(context.client, org, r[2]).then(
        () => true,
        () => false,
      ))
        ? r
        : null,
    ),
  );
  if (!allowed.some((r) => r?.[0] === section)) redirect("/403");
  const query = await searchParams;
  const period = periods.find((x) => x[0] === query.period)?.[0] ?? "week";
  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{current[1]}</h1>
      <nav aria-label="Raportointi" className="flex flex-wrap gap-3">
        {allowed.map(
          (r) =>
            r && (
              <Link
                key={r[0]}
                aria-current={section === r[0] ? "page" : undefined}
                className="inline-flex min-h-11 items-center underline"
                href={`/workspace/reports/${r[0]}?period=${period}`}
              >
                {r[1]}
              </Link>
            ),
        )}
      </nav>
      <nav aria-label="Ajanjakso" className="flex flex-wrap gap-2">
        {periods.map(([id, label]) => (
          <Link
            key={id}
            aria-current={period === id ? "true" : undefined}
            className="inline-flex min-h-11 items-center rounded border px-3"
            href={`/workspace/reports/${section}?period=${id}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      <p role="status">Varmennettua raporttitietolähdettä ei ole kytketty.</p>
      {section === "exports" ? (
        <button disabled type="button" className="min-h-11 rounded border px-3">
          Vie raportti
        </button>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {(reportMetrics[section] ?? []).map((x) => (
              <dl key={x} className="rounded border p-4">
                <dt>{x}</dt>
                <dd>Ei saatavilla</dd>
                <dd className="text-xs">Lähde ja päivitysaika: Ei saatavilla</dd>
              </dl>
            ))}
          </div>
          <section className="rounded border p-4">
            <h2 className="font-semibold">Kehitys ajanjaksolla</h2>
            <p>Ei varmennettua aikasarjaa.</p>
          </section>
        </>
      )}
    </section>
  );
}
