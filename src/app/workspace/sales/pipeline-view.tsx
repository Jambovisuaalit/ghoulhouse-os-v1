import Link from "next/link";

import { z } from "zod";

import { PageHeader, ViewState } from "@/components/ghoulhouse/patterns";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/authorization";
import { loadContactedPipeline } from "@/lib/workspace/contacted-pipeline";
import { loadPipelineHistory } from "@/lib/workspace/pipeline-history";
import { companyName, dateTime, money, opportunityRow, stageRow } from "@/lib/workspace/sales-data";
import type { workspaceContext } from "@/lib/workspace/server";

export async function PipelineView({
  context,
  feedback,
}: {
  context: Awaited<ReturnType<typeof workspaceContext>>;
  feedback?: { saved?: string; moved?: string };
}) {
  if (!context.active) return null;
  const { client, userId } = context;
  const org = context.active.id;
  const canUpdate = await requirePermission(client, org, "sales.update").then(
    () => true,
    () => false,
  );
  const canCreate = await requirePermission(client, org, "sales.create").then(
    () => true,
    () => false,
  );
  const results = await Promise.all([
    client
      .from("sales_pipeline_stages")
      .select("id,label,position,outcome,active", { count: "exact" })
      .eq("organization_id", org)
      .order("position")
      .limit(50),
    client
      .from("sales_opportunities")
      .select(
        "id,company_id,prospect_id,title,stage_id,estimated_monthly_value_cents,assigned_to,next_action,updated_at",
      )
      .eq("organization_id", org)
      .order("updated_at", { ascending: false })
      .limit(200),
    client
      .from("sales_stage_transitions")
      .select("from_stage_id,to_stage_id", { count: "exact" })
      .eq("organization_id", org)
      .limit(1000),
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
  const opportunities = z
    .array(opportunityRow.extend({ updated_at: z.string().refine((value) => Number.isFinite(Date.parse(value))) }))
    .safeParse(results[1].data);
  const transitions = z.array(z.object({ from_stage_id: z.uuid(), to_stage_id: z.uuid() })).safeParse(results[2].data);
  if (!stages.success || !opportunities.success || !transitions.success)
    return <ViewState kind="error" title="Myyntitietoja ei voitu varmentaa" />;
  if (results[0].count !== stages.data.length || results[2].count !== transitions.data.length)
    return (
      <ViewState
        kind="error"
        title="Vaiheiden tai siirtymien luettelo on puutteellinen"
        description="Vaihesiirrot on estetty. Tarkista organisaation prosessimääritys."
      />
    );
  const eligible = opportunities.data.length
    ? await client
        .from("crm_active_opportunities")
        .select("id")
        .eq("organization_id", org)
        .in(
          "id",
          opportunities.data.map((row) => row.id),
        )
        .limit(200)
    : { data: [], error: null };
  const active = z.array(z.object({ id: z.uuid() })).safeParse(eligible.data);
  if (eligible.error || !active.success) return <ViewState kind="error" title="Hyväksyntärajaa ei voitu varmentaa" />;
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
  const contacted = await loadContactedPipeline(
    client,
    org,
    userId,
    new Set(visible.filter((o) => activeIds.has(o.id)).map((o) => o.company_id)),
  ).catch(() => null);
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

  const history = await loadPipelineHistory(
    client,
    org,
    visible.map((row) => row.id),
  ).catch(() => null);
  return (
    <>
      {feedback?.saved === "true" && visible.some((row) => row.id === feedback.moved) && (
        <p role="status" className="ghds-panel">
          Vaihesiirto ja seuraava toimenpide tallennettu. Kortti on päivitetyssä vaiheessa.
        </p>
      )}
      <PageHeader
        title="Myyntiputki"
        description="Vaiheet ja sallitut siirtymät luetaan organisaation hyväksytystä prosessista. Siirto tallennetaan ja varmennetaan tietokannassa."
        action={
          <Button asChild variant="outline">
            <Link href="/workspace/crm/revenue">Tutkimus ja myyntimahdollisuudet</Link>
          </Button>
        }
      />
      <section className="space-y-3 rounded-lg border p-4" aria-label="Kontaktoidut prospektit">
        <header>
          <h2 className="font-semibold">Kontaktoitu – seurannassa {contacted ? `(${contacted.rows.length})` : ""}</h2>
          <p className="text-muted-foreground text-sm">
            Todennettu yhteydenotto ja avoin seurantatehtävä. Ei vielä myyntikvalifioitu eikä lasketa tarjous- tai
            myyntikantaan. Enintään 200 avointa seurantatehtävää.
          </p>
        </header>
        {!contacted && <p role="status">Kontaktointihistoriaa ei voitu varmentaa.</p>}
        {contacted?.rows.length === 0 && (
          <p className="text-muted-foreground text-sm">Ei varmennettuja seurantatehtäviä.</p>
        )}
        {contacted && contacted.rows.length > 0 && (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {contacted.rows.map(({ task, company, prospectId, lastContact }) => (
              <article key={company.id} className="ghds-panel flex w-72 shrink-0 flex-col gap-2">
                <Link className="font-semibold underline" href={`/workspace/crm/company?id=${company.id}`}>
                  {company.name}
                </Link>
                <span className="text-xs font-medium">HOLD · yhteydenotto kirjattu</span>
                <p className="text-sm">Viimeisin: {dateTime(lastContact)}</p>
                <p className="text-xs">
                  Seurannan vastuu: {task.assigned_to === userId && "Sinä"}
                  {task.assigned_to !== userId &&
                    task.assigned_to === company.assigned_to &&
                    (contacted.names.get(company.id) ?? "Nimi ei saatavilla")}
                  {task.assigned_to !== userId &&
                    task.assigned_to !== company.assigned_to &&
                    "Muu seurantatehtävän vastuuhenkilö"}
                </p>
                <p className="text-sm">Seuranta: {dateTime(task.due_at)}</p>
                <p className="text-sm">{company.next_action || "Seuraava toimenpide avoinna"}</p>
                {canCreate && task.assigned_to === userId ? (
                  <Link href={`/workspace/crm/revenue?id=${prospectId}#followup-task`} className="gh-primary-action">
                    Aseta jatkotehtävä
                  </Link>
                ) : (
                  <Link href={`/workspace/crm/revenue?id=${prospectId}`} className="gh-secondary-action">
                    Avaa prospektin tiedot
                  </Link>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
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
        <section className="flex min-w-0 gap-4 overflow-x-auto pb-3 focus-visible:outline" aria-label="Myyntiputki">
          {stages.data.map((stage) => {
            const rows = visible.filter((o) => o.stage_id === stage.id);
            const known = rows.filter((o) => o.estimated_monthly_value_cents !== null);
            return (
              <section
                key={stage.id}
                aria-label={`Vaihe: ${stage.label}`}
                className="flex w-72 shrink-0 flex-col gap-3 rounded-lg border p-3"
              >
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
                    <article
                      key={row.id}
                      id={`opportunity-${row.id}`}
                      aria-label={row.title}
                      className="ghds-panel flex min-w-0 flex-col gap-3 break-words"
                    >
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
                      {canCreate && stage.outcome === "open" && activeIds.has(row.id) && row.assigned_to === userId && (
                        <Link
                          className="gh-primary-action"
                          href={`/workspace/commercial/generator?company=${row.company_id}&opportunity=${row.id}`}
                        >
                          Luo tarjous
                        </Link>
                      )}
                      <p className="text-muted-foreground text-xs">Päivitetty {dateTime(row.updated_at)}</p>
                      {stage.outcome === "open" && !activeIds.has(row.id) && (
                        <p role="status">Lukittu: kontaktointikelpoisuus tai hyväksyntä ei ole voimassa.</p>
                      )}
                      <details>
                        <summary className="min-h-11 cursor-pointer text-sm underline">Vaihehistoria kortilla</summary>
                        {history === null && <p role="status">Vaihehistoriaa ei voitu ladata.</p>}
                        {history && (
                          <>
                            <ul className="space-y-2 text-xs">
                              {history.rows
                                .filter((event) => event.opportunityId === row.id)
                                .slice(0, 5)
                                .map((event) => (
                                  <li key={event.id}>
                                    {event.before
                                      ? `${stages.data.find((s) => s.id === event.before)?.label ?? "Vanha vaihe"} → `
                                      : "Kirjattu: "}
                                    {stages.data.find((s) => s.id === event.after)?.label ?? "Vanha vaihe"}
                                    <br />
                                    <time dateTime={event.occurredAt}>{dateTime(event.occurredAt)}</time>
                                  </li>
                                ))}
                            </ul>
                            {!history.rows.some((event) => event.opportunityId === row.id) && (
                              <p className="text-xs">Ei vaihetapahtumia haetussa historiassa.</p>
                            )}
                            <p className="text-muted-foreground text-xs">
                              Enintään 5 viimeisintä vaihemerkintää kortilla.
                              {history.truncated
                                ? " Putken yhteinen historiahaku on rajattu 1 000 viimeisimpään muutosmerkintään."
                                : ""}
                            </p>
                          </>
                        )}
                      </details>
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
                          <form
                            aria-label={`Siirrä: ${row.title}`}
                            action="/workspace/crm/revenue/save"
                            method="post"
                            className="flex flex-col gap-2"
                          >
                            <input type="hidden" name="return_to" value="kanban" />
                            <input type="hidden" name="expected_stage_id" value={row.stage_id} />
                            <input type="hidden" name="expected_updated_at" value={row.updated_at} />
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
                      {(!canUpdate || row.assigned_to !== userId) && (
                        <p className="text-muted-foreground text-xs">
                          Vain luku. Siirto edellyttää omaa vastuuta ja myynnin muokkausoikeutta.
                        </p>
                      )}
                      {canUpdate &&
                        row.assigned_to === userId &&
                        (!stage.active || !activeIds.has(row.id) || !targets.length) && (
                          <p className="text-muted-foreground text-xs">
                            Siirto ei ole käytettävissä: nykyinen kelpoisuus, aktiivinen vaihe ja sallittu kohdevaihe
                            vaaditaan.
                          </p>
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
        Lähteet: sales_opportunities, sales_pipeline_stages ja sales_stage_transitions. Historia: company_events.
        Näytetään enintään 200 viimeksi päivitettyä myyntimahdollisuutta. Vaihekohtaiset määrät ja summat koskevat vain
        näytettyjä kortteja, eivät koko rekisteriä. Arvot ovat arvioitua kuukausimyyntiä, eivät toteutunutta
        liikevaihtoa. Tutkimus ja kvalifiointi tehdään ennen aktiivista myyntijonoa. Näppäimistöllä käytettävä
        siirtolomake noudattaa samoja hyväksyntärajoja kuin suora API-kutsu.
      </p>
    </>
  );
}
