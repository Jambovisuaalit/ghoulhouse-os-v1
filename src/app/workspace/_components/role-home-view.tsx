import Link from "next/link";

import { KpiCard, PageHeader, StatusBadge } from "@/components/ghoulhouse/patterns";
import type { HomeTask, Loaded, RoleHomeData } from "@/lib/dashboard/role-home.server";
import type { TaskCompletionMode } from "@/lib/dashboard/task-completion";
import { dateTime, money } from "@/lib/workspace/sales-data";

import { ManagementOverview } from "./management-overview";
import { NextTaskPanel, TaskCompletedNotice } from "./next-task";
import { OperationsWorkflow } from "./operations-workflow";
import {
  ManagementHelp,
  ManagementStart,
  PersonalOverview,
  PersonalTaskActions,
  PersonalTaskCreate,
} from "./personal-management";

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

function ownerLabel(assignedTo: string | null, userId: string): string {
  if (assignedTo === null) return "Organisaation yhteinen tavoite";
  return assignedTo === userId ? "Oma" : `Jäsen ${assignedTo.slice(0, 8)}`;
}

function TaskGroup({
  title,
  result,
  userId,
  showOwner,
  personalActions,
  completion = "basic",
  compact,
  hideHeading,
}: {
  title: string;
  result: Loaded<HomeTask>;
  userId: string;
  showOwner?: boolean;
  personalActions?: boolean;
  completion?: TaskCompletionMode;
  compact?: boolean;
  hideHeading?: boolean;
}) {
  return (
    <section className="min-w-0">
      {!hideHeading && (
        <h3 className="font-semibold">
          {title}
          {result !== null && <span className="text-muted-foreground"> ({result.count})</span>}
        </h3>
      )}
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
                {"description" in task &&
                  task.description &&
                  (compact ? (
                    <details className="text-sm">
                      <summary className="cursor-pointer min-h-11 flex items-center font-medium underline">
                        Tehtävän ohje
                      </summary>
                      <p className="whitespace-pre-wrap pb-1">{task.description}</p>
                    </details>
                  ) : (
                    <p className="text-sm whitespace-pre-wrap">{task.description}</p>
                  ))}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted-foreground">{dateTime(task.due_at)}</span>
                  <StatusBadge tone={task.status === "in_progress" ? "info" : "neutral"}>
                    {task.status === "in_progress" ? "Työn alla" : "Avoin"}
                  </StatusBadge>
                  {!compact && "priority" in task && <span>Prioriteetti {task.priority}/5</span>}
                  {showOwner && <span>{ownerLabel(task.assigned_to, userId)}</span>}
                </div>
                {personalActions && task.assigned_to === userId && (
                  <PersonalTaskActions task={task} completion={completion} />
                )}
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
  personalActions,
  completion = "basic",
  id,
}: {
  title: string;
  buckets: RoleHomeData["work"];
  userId: string;
  showOwner?: boolean;
  sales?: boolean;
  personalActions?: boolean;
  completion?: TaskCompletionMode;
  id?: string;
}) {
  return (
    <section id={id} className="ghds-panel min-w-0 space-y-4 scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {sales && (
          <Link href="/workspace/tasks" className="inline-flex min-h-11 items-center underline">
            Kaikki myyntitehtävät
          </Link>
        )}
      </div>
      {personalActions && <PersonalTaskCreate />}
      <div className="grid gap-5 md:grid-cols-2">
        {buckets.map(({ period, result }) => (
          <TaskGroup
            key={period}
            title={periodLabels[period]}
            result={result}
            userId={userId}
            showOwner={showOwner}
            personalActions={personalActions}
            completion={completion}
          />
        ))}
      </div>
    </section>
  );
}

function CompletedWork({ data }: { data: RoleHomeData["completedWork"] }) {
  return (
    <details className="ghds-panel min-w-0 space-y-3" aria-label="Valmiit omat työtehtävät">
      <summary className="min-h-11 flex items-center cursor-pointer font-semibold">
        Valmiit omat työtehtävät{data !== null ? ` (${data.count})` : ""}
      </summary>
      {data === null ? (
        <ReloadNotice>Valmiita tehtäviä ei voitu ladata.</ReloadNotice>
      ) : data.rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">Ei valmiita työtehtäviä.</p>
      ) : (
        <ul className="divide-y">
          {data.rows.map((task) => (
            <li key={task.id} className="py-3 space-y-1 break-words">
              <p className="font-medium">{task.title}</p>
              <div className="flex flex-wrap gap-2 items-center text-xs">
                <StatusBadge tone="success">Valmis</StatusBadge>
                <span className="text-muted-foreground">
                  {task.completed_at ? dateTime(task.completed_at) : "Valmistumisaikaa ei ole kirjattu"}
                </span>
              </div>
              {task.completion_outcome && (
                <p className="text-sm break-words">
                  <span className="font-medium">Tulos: </span>
                  {task.completion_outcome}
                </p>
              )}
              {task.completion_evidence && (
                <p className="text-muted-foreground text-sm break-words">
                  <span className="font-medium">Todiste: </span>
                  {task.completion_evidence}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {data && data.count > data.rows.length && (
        <p className="text-muted-foreground text-xs">
          Näytetään {data.rows.length}/{data.count} viimeisintä valmista tehtävää.
        </p>
      )}
    </details>
  );
}

const workDayLabel = new Intl.DateTimeFormat("fi-FI", {
  weekday: "long",
  day: "numeric",
  month: "numeric",
  year: "numeric",
  timeZone: "Europe/Helsinki",
});

// Personal work list, not a second registry. The original verified request-scoped buckets remain the source.
function FocusTaskPanel({
  work,
  userId,
  completion,
}: {
  work: RoleHomeData["work"];
  userId: string;
  completion: TaskCompletionMode;
}) {
  const upcoming = work.find((bucket) => bucket.period === "upcoming")?.result ?? null;
  const immediate = work.filter(
    (bucket) => bucket.period !== "upcoming" && (bucket.result === null || bucket.result.count > 0),
  );
  const dayGroups = new Map<string, HomeTask[]>();
  for (const task of upcoming?.rows ?? []) {
    const day = task.due_at ? workDayLabel.format(new Date(task.due_at)) : "Ilman määräaikaa";
    const group = dayGroups.get(day) ?? [];
    group.push(task);
    dayGroups.set(day, group);
  }
  const hasImmediate = immediate.some(
    (bucket) => bucket.period !== "undated" && (bucket.result === null || bucket.result.count > 0),
  );
  return (
    <section id="omat-tyotehtavat" className="ghds-panel min-w-0 space-y-3 scroll-mt-24" aria-label="Omat työtehtävät">
      <h2 className="text-lg font-semibold">Omat työtehtävät</h2>
      <p className="text-muted-foreground text-sm">
        Avaa työpäivä ja tehtävän ohje. Merkitse tehtävä valmiiksi vasta, kun se on hoidettu.
      </p>
      <PersonalTaskCreate />
      {immediate.map(({ period, result }) => (
        <TaskGroup
          key={period}
          title={periodLabels[period]}
          result={result}
          userId={userId}
          personalActions
          completion={completion}
          compact
        />
      ))}
      {upcoming === null ? (
        <ReloadNotice>Tehtäviä ei voitu ladata.</ReloadNotice>
      ) : (
        <>
          {[...dayGroups.entries()].map(([day, rows], index) => (
            <details key={day} open={index === 0 && !hasImmediate} className="rounded-lg border p-3">
              <summary className="min-h-11 cursor-pointer font-semibold flex items-center">
                {day} · {rows.length} tehtävää
              </summary>
              <TaskGroup
                title={day}
                result={{ rows, count: rows.length }}
                userId={userId}
                personalActions
                completion={completion}
                compact
                hideHeading
              />
            </details>
          ))}
          {upcoming.count > upcoming.rows.length && (
            <p className="text-muted-foreground text-sm">
              Näytetään {upcoming.rows.length}/{upcoming.count} tulevaa tehtävää.
            </p>
          )}
        </>
      )}
      {immediate.length === 0 && upcoming?.count === 0 && (
        <p className="text-muted-foreground text-sm">Ei avoimia tehtäviä.</p>
      )}
    </section>
  );
}

function ShiftPanel({
  shifts,
  userId,
  team = false,
  currentWeek = false,
}: {
  shifts: RoleHomeData["shifts"];
  userId: string;
  team?: boolean;
  currentWeek?: boolean;
}) {
  return (
    <section className="ghds-panel min-w-0 space-y-3">
      <h2 className="text-lg font-semibold">
        {team ? "Organisaation työvuorot" : "Omat työvuorot"} · {currentWeek ? "tämä viikko" : "seuraavat 7 päivää"}
      </h2>
      {!team && (
        <p className="text-muted-foreground text-sm">
          OS:ään kirjatut työvuorot. Ajantasainen suunnittelu omassa Google-kalenterissa; ei henkilökohtaisten
          kalenteritietojen synkronointia.
        </p>
      )}
      {shifts === null ? (
        <ReloadNotice>Työvuoroja ei voitu ladata.</ReloadNotice>
      ) : shifts.rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {currentWeek ? "Ei työvuoroja tällä viikolla." : "Ei työvuoroja seuraavina seitsemänä päivänä."}
        </p>
      ) : (
        <ul className="divide-y">
          {shifts.rows.map((shift) => (
            <li key={shift.id} className="space-y-1 py-2 break-words">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">{shift.label}</p>
                <StatusBadge tone={shift.status === "confirmed" ? "success" : "warning"}>
                  {shift.status === "confirmed" ? "Vahvistettu" : "Luonnos"}
                </StatusBadge>
                {team && <span className="text-muted-foreground text-xs">{ownerLabel(shift.assigned_to, userId)}</span>}
              </div>
              <p className="text-muted-foreground text-sm">
                {dateTime(shift.starts_at)} – {dateTime(shift.ends_at)}
              </p>
              {shift.notes && <p className="text-sm whitespace-pre-wrap">{shift.notes}</p>}
            </li>
          ))}
        </ul>
      )}
      {shifts && (
        <p className="text-muted-foreground text-xs">
          Näytetään {shifts.rows.length}/{shifts.count} vuoroa. Suomen aika; luonnos ei ole vahvistettu työvuoro.
        </p>
      )}
    </section>
  );
}

const targetLabels: Record<string, string> = {
  contacted_companies: "Kontaktoidut yritykset",
  contract_backlog_eur: "Sopimuskannan tavoite",
  daily_contacted_companies: "Yhteydenotot työpäivässä",
  decision_maker_conversations: "Päättäjäkeskustelut",
  needs_assessments: "Tarvekartoitukset",
  new_customers: "Uudet asiakkaat",
  paid_new_customers: "Uudet maksavat asiakkaat",
  new_monthly_billing_eur: "Uuden kuukausilaskutuksen tavoite",
  offers: "Tarjoukset",
  verified_company_queue: "Varmennettujen yritysten jono",
};
const targetNumber = new Intl.NumberFormat("fi-FI", { maximumFractionDigits: 2 });
const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("fi-FI", { dateStyle: "short", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));
function TargetsPanel({
  targets,
  userId,
  queueCount,
  team = false,
}: {
  targets: RoleHomeData["targets"];
  userId: string;
  queueCount?: number | null;
  team?: boolean;
}) {
  return (
    <section className="ghds-panel min-w-0 space-y-3">
      <h2 className="text-lg font-semibold">{team ? "Organisaation myyntitavoitteet" : "Omat myyntitavoitteet"}</h2>
      <p className="text-muted-foreground text-sm">
        Voimassa olevat, tietokantaan tallennetut tavoitteet. Tavoite ei ole toteutunut myynti.
      </p>
      {targets === null ? (
        <ReloadNotice>Myyntitavoitteita ei voitu ladata.</ReloadNotice>
      ) : targets.rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">Ei voimassa olevia myyntitavoitteita.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {targets.rows.map((target) => (
            <li key={target.id} className="min-w-0 rounded-lg border p-3 break-words">
              <p className="font-medium">{targetLabels[target.metric_code] ?? target.metric_code}</p>
              <p className="mt-1 text-xl font-bold">
                {targetNumber.format(target.target_value)}{" "}
                <span className="text-sm font-normal">{target.metric_unit}</span>
              </p>
              <p className="text-muted-foreground mt-1 text-xs">
                {dateLabel(target.period_start)} – {dateLabel(target.period_end)}
              </p>
              {team && <p className="text-muted-foreground text-xs">{ownerLabel(target.assigned_to, userId)}</p>}
              {!team && target.metric_code === "verified_company_queue" && queueCount != null && (
                <p className="mt-1 text-sm">
                  Varmennettua jonossa: {queueCount}/{targetNumber.format(target.target_value)}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {targets && targets.count > targets.rows.length && (
        <p className="text-muted-foreground text-xs">
          Näytetään {targets.rows.length}/{targets.count} tavoitetta.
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

export function RoleHomeView({
  data,
  organization,
  focusOnly = false,
  justCompletedId = null,
}: {
  data: RoleHomeData;
  organization: string;
  focusOnly?: boolean;
  justCompletedId?: string | null;
}) {
  const {
    role,
    roles,
    day,
    work,
    salesTasks,
    team,
    shifts,
    teamShifts,
    targets,
    teamTargets,
    teamSalesTasks,
    teamAllowed,
    userId,
  } = data;
  const count = (buckets: typeof work, period: (typeof work)[number]["period"]) =>
    buckets.find((bucket) => bucket.period === period)?.result?.count ?? null;
  // The confirmation is derived from the user's own verified completed rows; an unknown id shows nothing.
  const justCompleted =
    justCompletedId === null ? null : (data.completedWork?.rows.find((task) => task.id === justCompletedId) ?? null);

  if (focusOnly) {
    return (
      <div className="space-y-4" data-workspace="focus">
        <p role="status" className="sr-only">
          Nykyinen organisaatio: {organization}
        </p>
        {justCompleted && <TaskCompletedNotice task={justCompleted} />}
        <NextTaskPanel work={work} salesTasks={salesTasks} completion={data.taskCompletion} focusOnly />
        <Link href="/workspace" className="gh-secondary-action">
          Näytä koko työpäivä
        </Link>
      </div>
    );
  }

  const focusedManagement = role?.id === "management" && teamAllowed && !data.salesAllowed && roles.length === 1;
  if (focusedManagement) {
    return (
      <div className="space-y-4" data-workspace="personal-operations">
        <p role="status" className="sr-only">
          Nykyinen organisaatio: {organization}
        </p>
        {justCompleted && <TaskCompletedNotice task={justCompleted} />}
        <NextTaskPanel work={work} salesTasks={salesTasks} completion={data.taskCompletion} />
        <PersonalOverview data={data} />
        <OperationsWorkflow data={data} mode="operations" />
        <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
          <div className="space-y-4 min-w-0">
            <FocusTaskPanel work={work} userId={userId} completion={data.taskCompletion} />
            <CompletedWork data={data.completedWork} />
          </div>
          <div id="tyoaikataulu" className="min-w-0 scroll-mt-24">
            <ShiftPanel shifts={data.weeklyShifts} userId={userId} currentWeek />
          </div>
        </div>
        <ManagementHelp teamAllowed={teamAllowed} focused />
        <details className="ghds-panel min-w-0 space-y-3">
          <summary className="min-h-11 flex items-center cursor-pointer font-semibold">
            Organisaation tilanne · avaa tarvittaessa
          </summary>
          <ManagementOverview data={data.management} />
          {team && <TaskPanel title="Organisaation työtehtävät" buckets={team} userId={userId} showOwner />}
          <ShiftPanel shifts={teamShifts} userId={userId} team />
          <TargetsPanel targets={teamTargets} userId={userId} team />
          <TargetsPanel targets={targets} userId={userId} />
        </details>
      </div>
    );
  }

  const leadWorkspace = role?.id === "management" && teamAllowed && data.salesAllowed;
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
      {justCompleted && <TaskCompletedNotice task={justCompleted} />}
      <NextTaskPanel work={work} salesTasks={salesTasks} completion={data.taskCompletion} />
      {role?.id === "management" && <ManagementStart data={data} />}
      {leadWorkspace && <OperationsWorkflow data={data} mode="lead" />}
      {leadWorkspace && <FocusTaskPanel work={work} userId={userId} completion={data.taskCompletion} />}
      {role?.id === "management" && !leadWorkspace && (
        <TaskPanel
          title="Omat työtehtävät"
          buckets={work}
          userId={userId}
          id="omat-tyotehtavat"
          personalActions={teamAllowed}
          completion={data.taskCompletion}
        />
      )}
      {data.salesAllowed && (
        <section className="gh-crm-start" aria-label="Päivän työ">
          <div>
            <p className="gh-eyebrow">Päivän työ</p>
            <h2>
              {count(salesTasks ?? [], "today") === null
                ? "Myyntitehtävät"
                : `${count(salesTasks ?? [], "today")} myyntitehtävää tänään`}
            </h2>
            <p>Avaa omat tehtävät tai varmennettu myyntijono. Seuranta ei itsessään anna kontaktointilupaa.</p>
          </div>
          <div className="gh-crm-actions">
            <Link href="/workspace/tasks" className="gh-primary-action">
              Omat tehtävät
            </Link>
            <Link href="/workspace/crm/queue" className="gh-secondary-action">
              Myyntijono
            </Link>
          </div>
        </section>
      )}
      <section aria-label="Päivän tilanne" className="gh-stat-grid gh-home-metrics">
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
        {teamSalesTasks && (
          <KpiCard label="Organisaation myyntitehtävät tänään" value={count(teamSalesTasks, "today")} />
        )}
        <KpiCard label="Omat työvuorot · 7 pv" value={shifts?.count ?? null} />
        {teamAllowed && <KpiCard label="Organisaation työvuorot · 7 pv" value={teamShifts?.count ?? null} />}
      </section>
      {role?.id === "management" && <ManagementOverview data={data.management} />}
      {role?.id !== "management" && <TaskPanel title="Omat työtehtävät" buckets={work} userId={userId} />}
      <CompletedWork data={data.completedWork} />
      {role?.id === "management" && <ManagementHelp teamAllowed={teamAllowed} />}
      {salesTasks && <TaskPanel title="Omat myyntitehtävät" buckets={salesTasks} userId={userId} sales />}
      <ShiftPanel shifts={shifts} userId={userId} />
      <TargetsPanel targets={targets} userId={userId} queueCount={data.queue?.count} />
      {leadWorkspace ? (
        <details id="tiimin-tilanne" className="ghds-panel min-w-0 space-y-3 scroll-mt-24">
          <summary className="min-h-11 flex items-center cursor-pointer font-semibold">
            Organisaation tehtävät, vuorot ja tavoitteet · avaa tarvittaessa
          </summary>
          {team && <TaskPanel title="Organisaation työtehtävät" buckets={team} userId={userId} showOwner />}
          {teamSalesTasks && (
            <TaskPanel title="Organisaation myyntitehtävät" buckets={teamSalesTasks} userId={userId} showOwner />
          )}
          <ShiftPanel shifts={teamShifts} userId={userId} team />
          <TargetsPanel targets={teamTargets} userId={userId} team />
        </details>
      ) : (
        <>
          {team && (
            <TaskPanel title="Organisaation työtehtävät" buckets={team} userId={userId} showOwner id="tiimin-tilanne" />
          )}
          {teamSalesTasks && (
            <TaskPanel title="Organisaation myyntitehtävät" buckets={teamSalesTasks} userId={userId} showOwner />
          )}
          {teamAllowed && <ShiftPanel shifts={teamShifts} userId={userId} team />}
          {teamAllowed && <TargetsPanel targets={teamTargets} userId={userId} team />}
        </>
      )}
      {role?.id === "management" && !teamAllowed && (
        <p className="text-muted-foreground text-sm">
          Organisaation työvuorojen, tehtävien ja tavoitteiden koonti edellyttää johdon työskentelyoikeutta. Näytetään
          omat tiedot.
        </p>
      )}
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
