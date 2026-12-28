import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/ghoulhouse/patterns";
import { loadActiveAccounts } from "@/lib/accounts/active-accounts";
import { loadOperationalAccounts } from "@/lib/accounts/operational-accounts";
import { accountMetrics, accountSections, onboardingItems } from "@/lib/accounts/registry";
import { requirePermission } from "@/lib/auth/authorization.server";
import { workspaceContext } from "@/lib/workspace/server";

import { ActiveAccounts } from "../_components/active-accounts";
import { OperationalAccounts } from "../_components/operational-accounts";

export default async function AccountsPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ page?: string; operationalPage?: string }>;
}) {
  const { section } = await params;
  const current = accountSections.find(([id]) => id === section);
  if (!current) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active.id;
  const accountsAllowed = await requirePermission(context.client, org, "accounts.read").then(
    () => true,
    () => false,
  );
  const managementAllowed =
    section === "customers" || section === "overview"
      ? await requirePermission(context.client, org, "management.read").then(
          () => true,
          () => false,
        )
      : false;
  if (!accountsAllowed && !managementAllowed) redirect("/403");
  const active =
    section === "customers" || section === "overview"
      ? await loadActiveAccounts(context.client, org, Number((await searchParams).page ?? 0)).catch(() => null)
      : null;
  const operational =
    section === "customers" || section === "overview"
      ? await loadOperationalAccounts(context.client, org, Number((await searchParams).operationalPage ?? 0)).catch(
          () => null,
        )
      : null;
  if (section === "customers") {
    const canOpenCrm = await requirePermission(context.client, org, "sales.read").then(
      () => true,
      () => false,
    );
    return (
      <section className="space-y-5">
        <PageHeader title="Aktiiviset asiakkaat" />
        <OperationalAccounts data={operational} canOpenCrm={canOpenCrm} />
        <ActiveAccounts data={active} canOpenCrm={canOpenCrm} />
      </section>
    );
  }
  const finance = await requirePermission(context.client, org, "finance.read").then(
    () => true,
    () => false,
  );
  const unavailable = (
    <p role="status" className="rounded-lg border p-4">
      Ei saatavilla. Asiakkuustietolähdettä ei ole kytketty.
    </p>
  );
  const panels =
    section === "overview"
      ? ["Myöhästyneet toimitukset", "Lähestyvät sopimuspäivät", "Käyttöönotot", "Seuraavat toimenpiteet"]
      : section === "risks"
        ? ["Kriittiset riskit", "Toimitusviiveet", "Avoimet riskitoimenpiteet"]
        : section === "renewals"
          ? ["Päättyvät määräaikaiset sopimukset", "Lähestyvät irtisanomisrajat", "Jatkokeskustelut"]
          : section === "feedback"
            ? ["Avoimet palautteet", "Ratkaistut palautteet"]
            : [];
  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{current[1]}</h1>
      {section === "overview" && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {accountMetrics
            .filter((label) => finance || label !== "Kuukausilaskutus")
            .map((label) => (
              <dl key={label} className="rounded-lg border p-4">
                <dt>{label}</dt>
                <dd className="mt-2 font-semibold">
                  {label === "Aktiiviset asiakkaat" ? (
                    <Link className="underline" href="/workspace/accounts/customers">
                      {active && operational ? active.count + operational.count : "Ei saatavilla"}
                    </Link>
                  ) : (
                    "Ei saatavilla"
                  )}
                </dd>
              </dl>
            ))}
        </div>
      )}
      {panels.length > 0 && (
        <div className="grid gap-3 lg:grid-cols-2">
          {panels.map((label) => (
            <section key={label} className="rounded-lg border p-4">
              <h2 className="mb-3 font-semibold">{label}</h2>
              {unavailable}
            </section>
          ))}
        </div>
      )}
      {section === "onboarding" && (
        <>
          <p role="status">Tarkistuslistan malli. Ei asiakaskohtaisia suoritustietoja.</p>
          <ul className="space-y-2">
            {onboardingItems.map((label) => (
              <li key={label} className="rounded border p-3">
                {label} — Ei saatavilla
              </li>
            ))}
          </ul>
          <h2 className="font-semibold">Seuraava toimenpide</h2>
          {unavailable}
        </>
      )}
    </section>
  );
}
