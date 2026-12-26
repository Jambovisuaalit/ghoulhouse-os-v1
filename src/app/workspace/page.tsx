import Link from "next/link";

import { z } from "zod";

import { KpiCard, PageHeader, ViewState } from "@/components/ghoulhouse/patterns";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/authorization.server";
import { allowedDashboards } from "@/lib/dashboard/access.server";
import { dateTime, money, opportunityRow, ownTasks } from "@/lib/workspace/sales-data";
import { workspaceContext } from "@/lib/workspace/server";

import { WorkspaceFailure } from "./context-view";

export default async function WorkspacePage() {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) return <WorkspaceFailure />;
  const { client, userId } = context;
  const org = context.active.id;
  const [sales, management, production, dashboards] = await Promise.all([
    requirePermission(client, org, "sales.read").then(
      () => true,
      () => false,
    ),
    requirePermission(client, org, "management.read").then(
      () => true,
      () => false,
    ),
    requirePermission(client, org, "production.read").then(
      () => true,
      () => false,
    ),
    allowedDashboards().catch(() => []),
  ]);
  const tasks = sales ? await ownTasks(client, org, userId).catch(() => null) : null;
  const open = tasks?.filter((task) => task.status === "open");
  let opportunities: z.infer<typeof opportunityRow>[] | null = null;
  let companyCount: number | null = null;
  if (sales) {
    const query = client
      .from("crm_active_opportunities")
      .select("id,company_id,prospect_id,title,stage_id,estimated_monthly_value_cents,assigned_to,next_action")
      .eq("organization_id", org)
      .limit(200);
    if (!management) query.eq("assigned_to", userId);
    const [result, count] = await Promise.all([
      query,
      client
        .from("crm_contactable_companies")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", org)
        .eq("assigned_to", userId),
    ]);
    const parsed = z.array(opportunityRow).safeParse(result.data);
    if (!result.error && parsed.success) opportunities = parsed.data;
    if (!count.error) companyCount = count.count;
  }
  const values = opportunities?.filter((o) => o.estimated_monthly_value_cents !== null);
  const total = values?.reduce((sum, o) => sum + (o.estimated_monthly_value_cents ?? 0), 0);
  let title = "Oma työpöytä";
  if (production) title = "Tuotannon työpöytä";
  if (sales) title = "Myynnin työpöytä";
  if (management) title = "Johdon työpöytä";
  const scope = management ? "Organisaation" : "Omat";
  const missing = values?.length !== opportunities?.length ? " Osa arvoista puuttuu." : "";
  return (
    <>
      <p role="status" className="sr-only">
        Nykyinen organisaatio: {context.active.name}
      </p>
      <PageHeader
        title={title}
        description="Päivän työ, seuraavat toimenpiteet ja olennaiset tiedot yhdessä paikassa."
      />
      <section aria-label="Tunnusluvut" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Arvioitu kuukausimyynti"
          value={sales && total !== undefined ? money(total) : null}
          description={
            sales
              ? `${scope} avoimet mahdollisuudet, enintään 200. Ei toteutunutta myyntiä.${missing}`
              : "Myyntitietojen oikeus puuttuu."
          }
        />
        <KpiCard
          label="Oma kontaktoitava myyntijono"
          value={companyCount}
          description="Vain hyväksytyt ja estotarkistetut yritykset."
        />
        <KpiCard
          label="Omat avoimet myyntitehtävät"
          value={open?.length ?? null}
          description="Enintään 100 omaa tehtävää."
        />
        <KpiCard
          label="Jatkuva liikevaihto (MRR)"
          value={null}
          description="Allekirjoitettuja sopimuksia ja laskutuslähdettä ei ole vielä kytketty. Tarjousarvoja ei lasketa liikevaihdoksi."
        />
      </section>
      {sales && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <section className="ghds-panel flex flex-col gap-4">
            <div className="flex flex-wrap justify-between gap-2">
              <h2 className="text-lg font-semibold">Tehtävät ja määräajat</h2>
              <Link href="/workspace/tasks" className="underline">
                Kaikki omat tehtävät
              </Link>
            </div>
            {!open ? (
              <p role="alert">Tehtäviä ei voitu ladata.</p>
            ) : (
              <>
                {!open.length && (
                  <p>Ei avoimia myyntitehtäviä. Lisää seuraava toimenpide yrityksen myyntiprosessissa.</p>
                )}
                <ul className="divide-y">
                  {open.slice(0, 6).map((task) => (
                    <li key={task.id} className="py-3">
                      <Link href={`/workspace/crm/revenue?id=${task.prospect_id}`} className="font-medium underline">
                        {task.title}
                      </Link>
                      <p className="text-muted-foreground text-xs">{dateTime(task.due_at)}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
          <section className="ghds-panel flex flex-col gap-4">
            <div className="flex flex-wrap justify-between gap-2">
              <h2 className="text-lg font-semibold">Avoimet myyntimahdollisuudet</h2>
              <Link href="/workspace/sales/kanban" className="underline">
                Myyntiputki
              </Link>
            </div>
            {!opportunities ? (
              <p role="alert">Myyntimahdollisuuksia ei voitu ladata.</p>
            ) : (
              <>
                {!opportunities.length && <p>Ei aktiivisia mahdollisuuksia. Aloita hyväksytystä prospektista.</p>}
                <ul className="divide-y">
                  {opportunities.slice(0, 6).map((o) => (
                    <li key={o.id} className="py-3">
                      <Link className="font-medium underline" href={`/workspace/crm/revenue?id=${o.prospect_id}`}>
                        {o.title}
                      </Link>
                      <p className="text-sm">{o.next_action}</p>
                      <span className="text-muted-foreground text-xs">
                        {o.estimated_monthly_value_cents === null
                          ? "Arvo puuttuu"
                          : `${money(o.estimated_monthly_value_cents)} / kk`}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
      )}
      {production && !sales && (
        <ViewState
          kind="empty"
          title="Tuotannon työjono odottaa tietolähdettä"
          description="Projektien, toimitusten ja hyväksyntöjen tilaa ei näytetä esimerkkidatana."
          action={
            <Button asChild variant="outline">
              <Link href="/workspace/projects/overview">Avaa projektit</Link>
            </Button>
          }
        />
      )}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Omat vastuualueet</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {dashboards.map((d) => (
            <Link key={d.id} href={`/workspace/dashboard/${d.id}`} className="ghds-panel font-medium underline">
              {d.title}
            </Link>
          ))}
        </div>
        {!dashboards.length && <p>Käyttöoikeuksia vastuualueisiin ei ole myönnetty tai niitä ei voitu varmentaa.</p>}
      </section>
    </>
  );
}
