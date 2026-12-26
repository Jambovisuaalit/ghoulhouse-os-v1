import Link from "next/link";
import { redirect } from "next/navigation";

import { TableRegion } from "@/components/ghoulhouse/patterns";
import { accountMetrics, accountSections, onboardingItems } from "@/lib/accounts/registry";
import { requirePermission } from "@/lib/auth/authorization.server";
import { workspaceContext } from "@/lib/workspace/server";

export default async function AccountsPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const current = accountSections.find(([id]) => id === section);
  if (!current) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active.id;
  if (
    !(await requirePermission(context.client, org, "accounts.read").then(
      () => true,
      () => false,
    ))
  )
    redirect("/403");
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
      <nav aria-label="Asiakkuudet" className="flex flex-wrap gap-3">
        {accountSections.map(([id, label]) => (
          <Link
            key={id}
            aria-current={section === id ? "page" : undefined}
            className="inline-flex min-h-11 items-center underline"
            href={`/workspace/accounts/${id}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {section === "overview" && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {accountMetrics
            .filter((label) => finance || label !== "Kuukausilaskutus")
            .map((label) => (
              <dl key={label} className="rounded-lg border p-4">
                <dt>{label}</dt>
                <dd className="mt-2 font-semibold">Ei saatavilla</dd>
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
      {section === "customers" && (
        <>
          <TableRegion label="Asiakasrekisteri">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {[
                    "Asiakas",
                    "Palvelut",
                    "Sopimustila",
                    "Vastuuhenkilö",
                    ...(finance ? ["Kuukausilaskutus", "Laskutustila"] : []),
                    "Toimitustila",
                    "Asiakkuusriski",
                    "Seuraava toimenpide",
                  ].map((label) => (
                    <th key={label} scope="col" className="p-3 text-left">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
            </table>
          </TableRegion>
          {unavailable}
        </>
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
