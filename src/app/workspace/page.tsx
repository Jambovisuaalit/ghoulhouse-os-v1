import Link from "next/link";

import { requirePermission } from "@/lib/auth/authorization.server";
import { allowedDashboards } from "@/lib/dashboard/access.server";
import { workspaceContext } from "@/lib/workspace/server";

import { Breadcrumb, WorkspaceFailure } from "./context-view";

export default async function WorkspacePage() {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) return <WorkspaceFailure />;
  const dashboards = await allowedDashboards().catch(() => []);
  const crmAllowed = await requirePermission(context.client, context.active.id, "sales.read").then(
    () => true,
    () => false,
  );
  const accountsAllowed = await requirePermission(context.client, context.active.id, "accounts.read").then(
    () => true,
    () => false,
  );
  const projectsAllowed = await requirePermission(context.client, context.active.id, "production.read").then(
    () => true,
    () => false,
  );
  const financeAllowed = await requirePermission(context.client, context.active.id, "finance.read").then(
    () => true,
    () => false,
  );
  const hrAllowed = await requirePermission(context.client, context.active.id, "hr.read").then(
    () => true,
    () => false,
  );
  const managementAllowed = await requirePermission(context.client, context.active.id, "management.read").then(
    () => true,
    () => false,
  );
  const technicalAllowed = await requirePermission(context.client, context.active.id, "technical.read").then(
    () => true,
    () => false,
  );
  const reportStart = managementAllowed
    ? "ceo"
    : crmAllowed
      ? "sales"
      : accountsAllowed
        ? "accounts"
        : projectsAllowed
          ? "production"
          : financeAllowed
            ? "finance"
            : null;
  const orgId = context.active.id;
  const metrics = crmAllowed
    ? await Promise.all(
        [
          { status: "Kontaktoitavat", view: "crm_contactable_companies" as const, filter: null },
          { status: "HOLD", view: "crm_companies" as const, filter: "HOLD" },
          { status: "ESTO", view: "crm_companies" as const, filter: "ESTO" },
          { status: "EPÄSELVÄ", view: "crm_companies" as const, filter: "EPÄSELVÄ" },
        ].map(async (metric) => {
          let query = context.client
            .from(metric.view)
            .select("id", { count: "exact", head: true })
            .eq("organization_id", orgId);
          if (metric.filter) query = query.eq("status", metric.filter);
          if (!managementAllowed) query = query.eq("assigned_to", context.userId);
          const result = await query;
          return { status: metric.status, count: result.error ? null : result.count };
        }),
      )
    : [];
  return (
    <>
      <Breadcrumb />
      <h1 className="text-2xl font-bold">
        {managementAllowed ? "Johdon työpöytä" : crmAllowed ? "Myynnin työpöytä" : "Työtila"}
      </h1>
      {crmAllowed && (
        <section aria-label="CRM-mittarit" className="space-y-3">
          <h2 className="text-lg font-semibold">{managementAllowed ? "Organisaation CRM" : "Oma myyntijono"}</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {metrics.map((metric) => (
              <div key={metric.status} className="bg-card rounded-lg border p-4">
                <p className="text-sm">{metric.status}</p>
                <p className="text-2xl font-semibold tabular-nums">{metric.count ?? "—"}</p>
                {metric.count === null && (
                  <p role="status" className="text-sm">
                    Tietoa ei saatavilla
                  </p>
                )}
              </div>
            ))}
          </div>
          <Link className="inline-flex min-h-11 items-center underline" href="/workspace/crm/queue">
            Avaa oma myyntijono
          </Link>
        </section>
      )}
      <p role="status">Nykyinen organisaatio: {context.active.name}</p>
      <Link className="inline-flex min-h-11 items-center underline" href="/auth/select-organization">
        Vaihda organisaatio
      </Link>
      <Link className="inline-flex min-h-11 items-center underline" href="/workspace/organization/overview">
        Organisaation tiedot
      </Link>
      {crmAllowed && (
        <Link className="inline-flex min-h-11 items-center underline" href="/workspace/crm/overview">
          CRM
        </Link>
      )}
      {crmAllowed && (
        <Link className="inline-flex min-h-11 items-center underline" href="/workspace/sales/overview">
          Myynnin työtila
        </Link>
      )}
      {crmAllowed && (
        <Link className="inline-flex min-h-11 items-center underline" href="/workspace/commercial/catalog">
          Kaupallinen järjestelmä
        </Link>
      )}
      {accountsAllowed && (
        <Link className="inline-flex min-h-11 items-center underline" href="/workspace/accounts/overview">
          Asiakkuudet
        </Link>
      )}
      {projectsAllowed && (
        <Link className="inline-flex min-h-11 items-center underline" href="/workspace/projects/overview">
          Projektinhallinta
        </Link>
      )}
      {projectsAllowed && (
        <Link className="inline-flex min-h-11 items-center underline" href="/workspace/production/overview">
          Tuotanto
        </Link>
      )}
      {projectsAllowed && (
        <Link className="inline-flex min-h-11 items-center underline" href="/workspace/assets/grid">
          Materiaalikirjasto
        </Link>
      )}
      {financeAllowed && (
        <Link className="inline-flex min-h-11 items-center underline" href="/workspace/finance/overview">
          Taloushallinto
        </Link>
      )}
      {hrAllowed && (
        <Link className="inline-flex min-h-11 items-center underline" href="/workspace/hr/overview">
          Henkilöstöhallinto
        </Link>
      )}
      <Link className="inline-flex min-h-11 items-center underline" href="/workspace/academy/overview">
        GhoulHouse Academy
      </Link>
      {reportStart && (
        <Link className="inline-flex min-h-11 items-center underline" href={`/workspace/reports/${reportStart}`}>
          Raportointikeskus
        </Link>
      )}
      {technicalAllowed && (
        <Link className="inline-flex min-h-11 items-center underline" href="/workspace/admin/health">
          Järjestelmänhallinta
        </Link>
      )}
      <section aria-label="Käytettävissä olevat dashboardit" className="grid gap-3 sm:grid-cols-2">
        {dashboards.map((dashboard) => (
          <Link
            key={dashboard.id}
            href={`/workspace/dashboard/${dashboard.id}`}
            className="bg-card min-h-11 rounded-lg border p-4 font-medium underline"
          >
            {dashboard.title}
          </Link>
        ))}
        {!dashboards.length && <p>Dashboardien käyttöoikeuksia ei voitu varmentaa.</p>}
      </section>
    </>
  );
}
