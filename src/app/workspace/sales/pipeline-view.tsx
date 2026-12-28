import Link from "next/link";

import { z } from "zod";

import { PageHeader, ViewState } from "@/components/ghoulhouse/patterns";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/authorization";
import { companyName, money, opportunityRow, stageRow } from "@/lib/workspace/sales-data";
import type { workspaceContext } from "@/lib/workspace/server";

export async function PipelineView({ context }: { context: Awaited<ReturnType<typeof workspaceContext>> }) {
  if (!context.active) return null;
  const { client, userId } = context;
  const org = context.active.id;
  const canUpdate = await requirePermission(client, org, "sales.update").then(
    () => true,
    () => false,
  );
  const results = await Promise.all([
    client
      .from("sales_pipeline_stages")
      .select("id,label,position,outcome,active")
      .eq("organization_id", org)
      .order("position")
      .limit(50),
    client
      .from("sales_opportunities")
      .select("id,company_id,prospect_id,title,stage_id,estimated_monthly_value_cents,assigned_to,next_action")
      .eq("organization_id", org)
      .order("updated_at", { ascending: false })
      .limit(200),
    client.from("sales_stage_transitions").select("from_stage_id,to_stage_id").eq("organization_id", org).limit(1000),
    client.from("crm_active_opportunities").select("id").eq("organization_id", org).limit(2000),
  ]);
  if (results.some((r) => r.error))
    return (
      <ViewState
        kind="error"
        title="Myyntiputkea ei voitu ladata"
        description="Tietolähde tai oikeus puuttuu. Tilasiirtoja ei sallita ilman varmennettua prosessia."
        action={<Link href="/workspace/sales/kanban">Yritä uudelleen</Link>}
      />
    );
  const stages = z.array(stageRow.extend({ active: z.boolean() })).safeParse(results[0].data);
  const opportunities = z.array(opportunityRow).safeParse(results[1].data);
  const transitions = z.array(z.object({ from_stage_id: z.uuid(), to_stage_id: z.uuid() })).safeParse(results[2].data);
  if (!stages.success || !opportunities.success || !transitions.success)
    return <ViewState kind="error" title="Myyntitietoja ei voitu varmentaa" />;
  const active = z.array(z.object({ id: z.uuid() })).safeParse(results[3].data);
  if (!active.success) return <ViewState kind="error" title="Hyväksyntärajaa ei voitu varmentaa" />;
  const activeIds = new Set(active.data.map((row) => row.id));
  // Blocked open opportunities are never shown as active pipeline cards; their
  // historical facts remain accessible from the company record.
  const visible = opportunities.data.filter((row) =>
    stages.data.some((stage) => stage.id === row.stage_id && (stage.outcome !== "open" || activeIds.has(row.id))),
  );
  const blockedCount = opportunities.data.filter(
    (row) =>
      stages.data.some((stage) => stage.id === row.stage_id && stage.outcome === "open") && !activeIds.has(row.id),
  ).length;
  const companyIds = [...new Set(visible.map((o) => o.company_id))];
  const companies = companyIds.length
    ? await client.from("crm_companies").select("id,name").eq("organization_id", org).in("id", companyIds)
    : { data: [], error: null };
  const names = z.array(companyName).safeParse(companies.data);
  if (companies.error || !names.success) return <ViewState kind="error" title="Yritystietoja ei voitu ladata" />;
  const ownerResult = visible.length
    ? await client.rpc("gh_crm_opportunity_owner_labels", {
        p_org: org,
        p_opportunity_ids: visible.map((row) => row.id),
      })
    : null;
  const ownerRows = z
    .array(z.object({ opportunity_id: z.uuid(), display_name: z.string() }))
    .safeParse(ownerResult?.data ?? []);
  const ownerNames =
    !ownerResult?.error && ownerRows.success
      ? new Map(ownerRows.data.map((row) => [row.opportunity_id, row.display_name]))
      : new Map<string, string>();

  return (
    <>
      <PageHeader
        title="Myyntiputki"
        description="Vaiheet ja sallitut siirtymät luetaan organisaation hyväksytystä prosessista. Siirto tallennetaan ja varmennetaan tietokannassa."
        action={
          <Button asChild variant="outline">
            <Link href="/workspace/crm/revenue">Tutkimus ja myyntimahdollisuudet</Link>
          </Button>
        }
      />
      {blockedCount > 0 && (
        <p role="status">
          {blockedCount} avointa myyntimahdollisuutta lukittu hyväksyntä- tai estotarkistukseen. Ne eivät näy
          aktiivisina kortteina.
        </p>
      )}
      {!stages.data.length ? (
        <ViewState
          kind="empty"
          title="Myyntivaiheita ei ole määritetty"
          description="Organisaation ylläpidon tulee hyväksyä vaiheet ja sallitut siirtymät ennen myyntiputken käyttöönottoa."
        />
      ) : (
        <section className="flex gap-4 overflow-x-auto pb-3" aria-label="Myyntiputki">
          {stages.data.map((stage) => {
            const rows = visible.filter((o) => o.stage_id === stage.id);
            const known = rows.filter((o) => o.estimated_monthly_value_cents !== null);
            return (
              <section key={stage.id} className="flex w-72 shrink-0 flex-col gap-3 rounded-lg border p-3">
                <header className="flex flex-col gap-1">
                  <h2 className="font-semibold">
                    {stage.label} <span className="text-muted-foreground">({rows.length})</span>
                    {!stage.active && <span className="text-xs"> · Lukittu</span>}
                  </h2>
                  <p className="text-muted-foreground text-xs">
                    {known.length === 0 && rows.length > 0
                      ? "Arvoja ei määritetty"
                      : `${money(known.reduce((sum, o) => sum + (o.estimated_monthly_value_cents ?? 0), 0))} / kk`}
                    {known.length < rows.length ? " · osa arvoista puuttuu" : ""}
                  </p>
                </header>
                {!rows.length && <p className="text-muted-foreground text-sm">Ei myyntimahdollisuuksia.</p>}
                {rows.map((row) => {
                  const targets = stages.data.filter(
                    (s) =>
                      s.active && transitions.data.some((t) => t.from_stage_id === stage.id && t.to_stage_id === s.id),
                  );
                  return (
                    <article key={row.id} className="ghds-panel flex flex-col gap-3">
                      <Link className="font-semibold underline" href={`/workspace/crm/company?id=${row.company_id}`}>
                        {names.data.find((c) => c.id === row.company_id)?.name ?? "Yritys"}
                      </Link>
                      <Link href={`/workspace/crm/revenue?id=${row.prospect_id}`} className="text-sm underline">
                        {row.title}
                      </Link>
                      <p>
                        {row.estimated_monthly_value_cents === null
                          ? "Arvoa ei määritetty"
                          : `${money(row.estimated_monthly_value_cents)} / kk`}
                      </p>
                      <p className="text-xs">
                        Vastuuhenkilö:{" "}
                        {ownerNames.get(row.id) ??
                          (row.assigned_to === userId ? "Sinä (nimeä ei voitu ladata)" : "Nimi ei saatavilla")}
                      </p>
                      <p className="text-sm">Seuraavaksi: {row.next_action || "Tieto puuttuu"}</p>
                      {stage.outcome === "open" && !activeIds.has(row.id) && (
                        <p role="status">Lukittu: kontaktointikelpoisuus tai hyväksyntä ei ole voimassa.</p>
                      )}
                      <Link
                        className="text-xs underline"
                        href={`/workspace/crm/company?id=${row.company_id}#company-work`}
                      >
                        Vaihehistoria
                      </Link>
                      {canUpdate &&
                        stage.active &&
                        activeIds.has(row.id) &&
                        row.assigned_to === userId &&
                        targets.length > 0 && (
                          <form action="/workspace/crm/revenue/save" method="post" className="flex flex-col gap-2">
                            <input type="hidden" name="action" value="opportunity-update" />
                            <input type="hidden" name="prospect_id" value={row.prospect_id} />
                            <input type="hidden" name="opportunity_id" value={row.id} />
                            <input type="hidden" name="title" value={row.title} />
                            <label htmlFor={`stage-${row.id}`} className="text-xs font-medium">
                              Seuraava vaihe
                            </label>
                            <select
                              id={`stage-${row.id}`}
                              name="stage_id"
                              defaultValue=""
                              required
                              className="min-h-11 rounded border p-2"
                            >
                              <option value="" disabled>
                                Valitse sallittu siirtymä
                              </option>
                              {targets.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.label}
                                </option>
                              ))}
                            </select>
                            <label htmlFor={`action-${row.id}`} className="text-xs font-medium">
                              Seuraava toimenpide
                            </label>
                            <input
                              id={`action-${row.id}`}
                              name="next_action"
                              required
                              maxLength={500}
                              defaultValue={row.next_action}
                              className="min-h-11 rounded border p-2"
                            />
                            <Button type="submit" variant="outline">
                              Tallenna vaihesiirto
                            </Button>
                          </form>
                        )}
                    </article>
                  );
                })}
              </section>
            );
          })}
        </section>
      )}
      <p className="text-muted-foreground text-xs">
        Näytetään enintään 200 myyntimahdollisuutta. Arvot ovat arvioitua kuukausimyyntiä, eivät toteutunutta
        liikevaihtoa. Tutkimus ja kvalifiointi tehdään ennen aktiivista myyntijonoa. Näppäimistöllä käytettävä
        siirtolomake noudattaa samoja hyväksyntärajoja kuin suora API-kutsu.
      </p>
    </>
  );
}
