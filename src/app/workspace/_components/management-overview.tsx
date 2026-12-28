import type { loadManagementOverview } from "@/lib/dashboard/management-overview";
import { dateTime, money } from "@/lib/workspace/sales-data";

type Data = Awaited<ReturnType<typeof loadManagementOverview>>;
export function ManagementOverview({ data }: { data: Data }) {
  return (
    <section aria-label="Johdon liiketoimintatilanne" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Myynnin ja kassan tilanne</h2>
        <a href="/workspace/dashboard/management" className="inline-flex min-h-11 items-center underline">
          Päivitä tiedot
        </a>
      </div>
      {!data ? (
        <p role="alert">Johdon koontia ei voitu varmentaa. Tietoja ei korvata nollilla.</p>
      ) : (
        <>
          <p className="text-muted-foreground text-sm">
            Aktiivinen organisaatio. Kuukausimittarit Suomen ajassa {dateTime(data.period.start)} alkaen. Muut mittarit
            kuvaavat lukuhetken tilannetta. Päivitetty tarkoittaa onnistuneen lähdehaun aikaa, ei lähdetietueiden
            viimeisintä muokkausta. Näkymä ei päivity automaattisesti.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {data.metrics.map((metric) => (
              <dl key={metric.id} data-metric={metric.id} className="ghds-panel min-w-0 space-y-2 break-words">
                <dt className="font-semibold">{metric.label}</dt>
                <dd className="text-2xl font-bold tabular-nums">
                  {metric.value === null && "Ei saatavilla"}
                  {metric.value !== null &&
                    (metric.unit === "eur" ? money(metric.value) : new Intl.NumberFormat("fi-FI").format(metric.value))}
                </dd>
                <dd className="text-sm">{metric.detail}</dd>
                <dd className="text-muted-foreground text-xs">Tietolähde: {metric.source}</dd>
                <dd className="text-muted-foreground text-xs">
                  Päivitetty (luku):{" "}
                  {metric.readAt ? <time dateTime={metric.readAt}>{dateTime(metric.readAt)}</time> : "Ei saatavilla"}
                </dd>
                {metric.sourceAt && (
                  <dd className="text-muted-foreground text-xs">
                    Lähdeaineisto päivitetty: <time dateTime={metric.sourceAt}>{dateTime(metric.sourceAt)}</time>
                  </dd>
                )}
              </dl>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
