import Link from "next/link";

import { KpiCard, PageHeader, StatusBadge } from "@/components/ghoulhouse/patterns";
import type { HomeTask, Loaded, RoleHomeData } from "@/lib/dashboard/role-home.server";
import { dateTime, money } from "@/lib/workspace/sales-data";

const periodLabels = {
  overdue: "Erääntyneet",
  today: "Tänään",
  upcoming: "Tulevat",
  undated: "Ilman määräaikaa",
} as const;

function ReloadNotice({ children }: { children: string }) {
  return (
    <p role="alert" className="text-sm">
      {children} Tietojen puuttuminen ei tarkoita nollaa.
    </p>
  );
}

function TaskGroup({
  title,
  result,
  userId,
  showOwner,
}: {
  title: string;
  result: Loaded<HomeTask>;
  userId: string;
  showOwner?: boolean;
}) {
  return (
    <section className="min-w-0">
      <h3 className="font-semibold">
        {title}
        {result !== null && <span className="text-muted-foreground"> ({result.count})</span>}
      </h3>
      {result === null ? (
        <ReloadNotice>Tehtäviä ei voitu ladata.</ReloadNotice>
      ) : result.rows.length === 0 ? (
        <p className="text-muted-foreground mt-2 text-sm">Ei avoimia tehtäviä.</p>
      ) : (
        <>
          <ul className="divide-y">
            {result.rows.map((task) => (
              <li key={task.id} className="space-y-1 py-3 break-words">
                {"prospect_id" in task ? (
                  <Link href={`/workspace/crm/revenue?id=${task.prospect_id}`} className="font-medium underline">
                    {task.title}
                  </Link>
                ) : (
                  <p className="font-medium">{task.title}</p>
                )}
                {"description" in task && task.description && (
                  <p className="whitespace-pre-wrap text-sm">{task.description}</p>
                )}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted-foreground">{dateTime(task.due_at)}</span>
                  <StatusBadge tone={task.status === "in_progress" ? "info" : "neutral"}>
                    {task.status === "in_progress" ? "Työn alla" : "Avoin"}
                  </StatusBadge>
                  {showOwner && <span>{task.assigned_to === userId ? "Oma tehtävä" : "Toisen jäsenen tehtävä"}</span>}
                </div>
              </li>
            ))}
          </ul>
          {result.count > result.rows.length && (
            <p className="text-muted-foreground text-xs">
              Näytetään {result.rows.length}/{result.count} tehtävää.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function TaskPanel({
  title,
  buckets,
  userId,
  showOwner,
  sales,
}: {
  title: string;
  buckets: RoleHomeData["work"];
  userId: string;
  showOwner?: boolean;
  sales?: boolean;
}) {
  return (
    <section className="ghds-panel min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {sales && (
          <Link href="/workspace/tasks" className="inline-flex min-h-11 items-center underline">
            Kaikki myyntitehtävät
          </Link>
        )}
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {buckets.map(({ period, result }) => (
          <TaskGroup key={period} title={periodLabels[period]} result={result} userId={userId} showOwner={showOwner} />
        ))}
      </div>
    </section>
  );
}

function ShiftPanel({ shifts }: { shifts: RoleHomeData["shifts"] }) {
  return (
    <section className="ghds-panel min-w-0 space-y-3">
      <h2 className="text-lg font-semibold">Tänään · omat vahvistetut työvuorot</h2>
      {shifts === null ? (
        <ReloadNotice>Työvuoroja ei voitu ladata.</ReloadNotice>
      ) : shifts.rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">Ei vahvistettuja työvuoroja tänään.</p>
      ) : (
        <ul className="divide-y">
          {shifts.rows.map((shift) => (
            <li key={shift.id} className="space-y-1 py-2 break-words">
              <p className="font-medium">{shift.label}</p>
              <p className="text-muted-foreground text-sm">
                {dateTime(shift.starts_at)} – {dateTime(shift.ends_at)}
              </p>
            </li>
          ))}
        </ul>
      )}
      {shifts && shifts.count > shifts.rows.length && (
        <p className="text-muted-foreground text-xs">
          Näytetään {shifts.rows.length}/{shifts.count} vuoroa.
        </p>
      )}
    </section>
  );
}

function OpportunityPanel({ data }: { data: RoleHomeData }) {
  const { opportunities, role, queue } = data;
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      {role?.id === "sales" && (
        <section className="ghds-panel min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Oma kontaktoitava myyntijono</h2>
            <Link href="/workspace/crm/queue" className="inline-flex min-h-11 items-center underline">
              Avaa myyntijono
            </Link>
          </div>
          {queue === null ? (
            <ReloadNotice>Myyntijonoa ei voitu ladata.</ReloadNotice>
          ) : queue.rows.length === 0 ? (
            <p className="text-muted-foreground text-sm">Ei hyväksyttyjä kontaktoitavia yrityksiä omassa jonossa.</p>
          ) : (
            <ul className="divide-y">
              {queue.rows.map((company) => (
                <li key={company.id} className="space-y-1 py-3 break-words">
                  <Link href={`/workspace/crm/company?id=${company.id}`} className="font-medium underline">
                    {company.name}
                  </Link>
                  <p className="text-sm">{company.next_action || "Seuraavaa toimenpidettä ei ole kirjattu."}</p>
                </li>
              ))}
            </ul>
          )}
          {queue && queue.count > queue.rows.length && (
            <p className="text-muted-foreground text-xs">
              Näytetään {queue.rows.length}/{queue.count} yritystä.
            </p>
          )}
        </section>
      )}
      <section className="ghds-panel min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">
            {role?.id === "management"
              ? "Organisaation avoimet myyntimahdollisuudet"
              : "Omat avoimet myyntimahdollisuudet"}
          </h2>
          <Link href="/workspace/sales/kanban" className="inline-flex min-h-11 items-center underline">
            Avaa myyntiputki
          </Link>
        </div>
        {opportunities === null ? (
          <ReloadNotice>Myyntimahdollisuuksia ei voitu ladata.</ReloadNotice>
        ) : opportunities.rows.length === 0 ? (
          <p className="text-muted-foreground text-sm">Ei avoimia myyntimahdollisuuksia.</p>
        ) : (
          <ul className="divide-y">
            {opportunities.rows.map((o) => (
              <li key={o.id} className="space-y-1 py-3 break-words">
                <Link href={`/workspace/crm/revenue?id=${o.prospect_id}`} className="font-medium underline">
                  {o.title}
                </Link>
                <p className="text-sm">{o.next_action || "Seuraavaa toimenpidettä ei ole kirjattu."}</p>
                {o.estimated_monthly_value_cents !== null && (
                  <p className="text-muted-foreground text-xs">Arvio: {money(o.estimated_monthly_value_cents)} / kk</p>
                )}
              </li>
            ))}
          </ul>
        )}
        {opportunities && opportunities.count > opportunities.rows.length && (
          <p className="text-muted-foreground text-xs">
            Näytetään {opportunities.rows.length}/{opportunities.count} mahdollisuutta.
          </p>
        )}
      </section>
    </div>
  );
}

export function RoleHomeView({ data, organization }: { data: RoleHomeData; organization: string }) {
  const { role, roles, day, work, salesTasks, team, shifts, userId } = data;
  const count = (buckets: typeof work, period: (typeof work)[number]["period"]) =>
    buckets.find((bucket) => bucket.period === period)?.result?.count ?? null;

  return (
    <div className="space-y-4">
      <p role="status" className="sr-only">
        Nykyinen organisaatio: {organization}
      </p>
      <PageHeader title={role?.title ?? "Oma työpöytä"} description={day.label} />
      {roles.length > 1 && (
        <nav aria-label="Roolikohtaiset työpöydät" className="flex flex-wrap gap-2">
          {roles.map((item) => (
            <Link
              key={item.id}
              href={`/workspace/dashboard/${item.id}`}
              aria-current={item.id === role?.id ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-md border px-3 text-sm font-medium ${item.id === role?.id ? "bg-muted underline" : ""}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
      <section aria-label="Päivän tilanne" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Omat erääntyneet työtehtävät" value={count(work, "overdue")} />
        <KpiCard label="Omat työtehtävät tänään" value={count(work, "today")} />
        {team && <KpiCard label="Organisaation erääntyneet työtehtävät" value={count(team, "overdue")} />}
        {team && <KpiCard label="Organisaation työtehtävät tänään" value={count(team, "today")} />}
        {role?.id === "sales" && <KpiCard label="Oma kontaktoitava myyntijono" value={data.queue?.count ?? null} />}
        {data.salesAllowed && (
          <KpiCard
            label={role?.id === "management" ? "Organisaation avoimet mahdollisuudet" : "Omat avoimet mahdollisuudet"}
            value={data.opportunities?.count ?? null}
          />
        )}
        {salesTasks && <KpiCard label="Omat myyntitehtävät tänään" value={count(salesTasks, "today")} />}
      </section>
      <TaskPanel title="Omat työtehtävät" buckets={work} userId={userId} />
      {salesTasks && <TaskPanel title="Omat myyntitehtävät" buckets={salesTasks} userId={userId} sales />}
      {team && <TaskPanel title="Organisaation määräajat" buckets={team} userId={userId} showOwner />}
      <ShiftPanel shifts={shifts} />
      {data.salesAllowed && <OpportunityPanel data={data} />}
      {role?.id === "accounts" && (
        <p role="status" className="text-muted-foreground text-sm">
          <Link href="/workspace/accounts/customers" className="underline">
            Avaa aktiiviset asiakkaat
          </Link>
          . Toimitusrekisteriä ei ole vielä kytketty.
        </p>
      )}
    </div>
  );
}
