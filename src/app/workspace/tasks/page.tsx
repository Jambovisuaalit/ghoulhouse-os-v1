import Link from "next/link";
import { redirect } from "next/navigation";

import { z } from "zod";

import { PageHeader, StatusBadge, ViewState } from "@/components/ghoulhouse/patterns";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/authorization.server";
import { helsinkiDay } from "@/lib/dashboard/role-home";
import { dateTime, ownTasks } from "@/lib/workspace/sales-data";
import { workspaceContext } from "@/lib/workspace/server";

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active.id,
    client = context.client;
  await requirePermission(client, org, "sales.read").catch(() => redirect("/403"));
  const [canUpdate, canCreate] = await Promise.all([
    requirePermission(client, org, "sales.update").then(
      () => true,
      () => false,
    ),
    requirePermission(client, org, "sales.create").then(
      () => true,
      () => false,
    ),
  ]);
  const state = (await searchParams).state === "done" ? "done" : "open";
  const tasks = await ownTasks(client, org, context.userId, state).catch(() => null);
  const prospects = tasks?.length
    ? await client
        .from("prospects")
        .select("id,company_id")
        .eq("organization_id", org)
        .in("id", [...new Set(tasks.map((task) => task.prospect_id))])
    : null;
  const prospectRows = z
    .array(z.object({ id: z.uuid(), company_id: z.uuid().nullable() }))
    .safeParse(prospects?.data ?? []);
  const companyIds = prospectRows.success ? prospectRows.data.flatMap((p) => (p.company_id ? [p.company_id] : [])) : [];
  const opportunityIds = tasks?.flatMap((task) => (task.opportunity_id ? [task.opportunity_id] : [])) ?? [];
  const [companies, opportunities] = await Promise.all([
    companyIds.length
      ? client
          .from("crm_companies")
          .select("id,name")
          .eq("organization_id", org)
          .in("id", [...new Set(companyIds)])
      : null,
    opportunityIds.length
      ? client
          .from("sales_opportunities")
          .select("id,title,prospect_id")
          .eq("organization_id", org)
          .in("id", [...new Set(opportunityIds)])
      : null,
  ]);
  const companyRows = z.array(z.object({ id: z.uuid(), name: z.string() })).safeParse(companies?.data ?? []),
    opportunityRows = z
      .array(z.object({ id: z.uuid(), title: z.string(), prospect_id: z.uuid() }))
      .safeParse(opportunities?.data ?? []);
  const companyLinks = new Map(
    prospectRows.success && !prospects?.error ? prospectRows.data.map((row) => [row.id, row.company_id]) : [],
  );
  const companyNames = new Map(
    companyRows.success && !companies?.error ? companyRows.data.map((row) => [row.id, row.name]) : [],
  );
  const oppNames = new Map(
    opportunityRows.success && !opportunities?.error ? opportunityRows.data.map((row) => [row.id, row]) : [],
  );
  const now = new Date();
  const day = helsinkiDay(now),
    start = Date.parse(day.start),
    end = Date.parse(day.end);
  const groups =
    state === "done"
      ? [{ label: "Valmiit", rows: tasks ?? [] }]
      : [
          {
            label: "Myöhästyneet",
            rows: tasks?.filter((t) => t.due_at !== null && Date.parse(t.due_at) < start) ?? [],
          },
          {
            label: "Tänään erääntyvät",
            rows:
              tasks?.filter((t) => t.due_at !== null && Date.parse(t.due_at) >= start && Date.parse(t.due_at) < end) ??
              [],
          },
          { label: "Tulevat", rows: tasks?.filter((t) => t.due_at !== null && Date.parse(t.due_at) >= end) ?? [] },
          {
            label: "Ei määräaikaa",
            rows: tasks?.filter((t) => t.due_at === null || !Number.isFinite(Date.parse(t.due_at))) ?? [],
          },
        ];
  return (
    <>
      <PageHeader
        title="Omat tehtävät"
        action={
          canCreate ? (
            <Link className="gh-primary-action" href="/workspace/crm/revenue">
              + Uusi tehtävä
            </Link>
          ) : undefined
        }
      />
      <nav aria-label="Tehtävien tila" className="gh-segmented">
        <Link aria-current={state === "open" ? "page" : undefined} href="/workspace/tasks">
          Avoimet
        </Link>
        <Link aria-current={state === "done" ? "page" : undefined} href="/workspace/tasks?state=done">
          Valmiit
        </Link>
      </nav>
      {tasks === null ? (
        <ViewState
          kind="error"
          title="Tehtäviä ei voitu ladata"
          description="Tämä ei tarkoita, ettei tehtäviä olisi."
          action={
            <Link
              className="gh-text-action"
              href={state === "done" ? "/workspace/tasks?state=done" : "/workspace/tasks"}
            >
              Yritä uudelleen
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <section className="gh-task-summary" aria-label="Tehtävien yhteenveto">
            {groups.map((group, index) =>
              group.rows.length ? (
                <a key={group.label} href={`#task-group-${index}`} className="gh-task-count">
                  <strong>{group.rows.length}</strong>
                  <span>{group.label}</span>
                </a>
              ) : (
                <div key={group.label} className="gh-task-count" data-empty="true">
                  <strong>0</strong>
                  <span>{group.label}</span>
                </div>
              ),
            )}
          </section>
          {state === "open" && (
            <p className="gh-task-note">Automaattinen seuranta on tarkistus, ei kontaktointilupa. Suomen aika.</p>
          )}
          {tasks.length === 0 && (
            <ViewState kind="empty" title={state === "done" ? "Ei valmiita tehtäviä" : "Ei avoimia tehtäviä"} />
          )}
          {groups.map((group, index) =>
            group.rows.length ? (
              <section key={group.label} id={`task-group-${index}`} className="gh-task-group">
                <h2 className="gh-task-group-heading">
                  {group.label} ({group.rows.length})
                </h2>
                <ul className="gh-task-list">
                  {group.rows.map((task) => {
                    const company = companyLinks.get(task.prospect_id);
                    const opp = task.opportunity_id ? oppNames.get(task.opportunity_id) : null;
                    return (
                      <li key={task.id} className="gh-task-row">
                        <div className="gh-task-copy">
                          <Link href={`/workspace/crm/revenue?id=${task.prospect_id}`} className="gh-task-title">
                            {task.title}
                          </Link>
                          <span className="text-muted-foreground text-sm">{dateTime(task.due_at)}</span>
                          {company && companyNames.has(company) ? (
                            <Link className="text-sm underline" href={`/workspace/crm/company?id=${company}`}>
                              {companyNames.get(company) ?? "Yrityksen nimi ei saatavilla"}
                            </Link>
                          ) : (
                            <span>Yritys linkittämättä tai tietoa ei voitu ladata.</span>
                          )}
                          {opp && opp.prospect_id === task.prospect_id ? (
                            <Link className="text-sm underline" href={`/workspace/crm/revenue?id=${task.prospect_id}`}>
                              Myyntimahdollisuus: {opp.title}
                            </Link>
                          ) : (
                            <span className="text-muted-foreground text-xs">
                              {task.opportunity_id
                                ? "Myyntimahdollisuuden tietoja ei voitu ladata"
                                : "Yrityksen yleinen tehtävä – ei myyntimahdollisuutta"}
                            </span>
                          )}
                          {task.automation_key && <span className="text-xs">Automaattinen seurantatarkistus</span>}
                        </div>
                        <StatusBadge tone={task.status === "done" ? "success" : "neutral"}>
                          {task.status === "done" ? "Valmis" : "Avoin"}
                        </StatusBadge>
                        {canUpdate && (
                          <form action="/workspace/crm/revenue/save" method="post">
                            <input type="hidden" name="action" value="task-update" />
                            <input type="hidden" name="prospect_id" value={task.prospect_id} />
                            <input type="hidden" name="task_id" value={task.id} />
                            <input type="hidden" name="return_to" value="tasks" />
                            <input type="hidden" name="status" value={task.status === "done" ? "open" : "done"} />
                            <Button variant="outline" type="submit">
                              {task.status === "done" ? "Avaa uudelleen" : "Merkitse valmiiksi"}
                            </Button>
                          </form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null,
          )}
        </div>
      )}
      {tasks?.length === 100 && <p role="status">Näytetään enintään 100 tehtävää määräaikajärjestyksessä.</p>}
    </>
  );
}
