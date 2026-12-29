import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader, ViewState } from "@/components/ghoulhouse/patterns";
import { requirePermission } from "@/lib/auth/authorization.server";
import { loadResearchBatches } from "@/lib/workspace/research-data";
import { workspaceContext } from "@/lib/workspace/server";

export const dynamic = "force-dynamic";

const statusLabels = { open: "Avoin", in_progress: "Kesken", done: "Valmis" };
const formatDay = (day: string) => day.slice(6, 8) + "." + day.slice(4, 6) + "." + day.slice(0, 4);

export default async function ResearchPage() {
  const ctx = await workspaceContext().catch(() => null);
  if (!ctx?.active) redirect("/403");
  const org = ctx.active.id;
  const read = await requirePermission(ctx.client, org, "management.read").catch(() => null);
  if (read?.userId !== ctx.userId) redirect("/403");
  const batches = await loadResearchBatches(ctx.client, org).catch(() => null);
  if (!batches)
    return (
      <ViewState
        kind="error"
        title="Tutkimusaineistoa ei voitu varmentaa"
        description="Yritä myöhemmin uudelleen. Virhettä ei näytetä tyhjänä tutkimusjonona."
      />
    );

  return (
    <div className="min-w-0 space-y-4">
      <PageHeader
        title="Yritystutkimus"
        description="Omat tutkimuserät · vain luku"
        action={
          <Link href="/workspace#omat-tyotehtavat" className="gh-secondary-action">
            Omat työtehtävät
          </Link>
        }
      />
      <section className="ghds-panel space-y-2" aria-label="Tutkimuksen ohje">
        <h2 className="font-semibold">Tarkista, älä kontaktoi tämän listan perusteella</h2>
        <p className="text-sm text-muted-foreground">
          Varmista yrityksen nimi, Y-tunnus ja yhteystiedon lähde. Puhelinehdokas ei ole varmennettu puhelinnumero
          eikä lupa soittaa. Kirjaa epäselvyydet omaan työtehtävään ja toimita ne johdon tarkistettavaksi.
          Näkymä ei muuta kontaktointilupia.
        </p>
        <p className="text-sm font-medium">
          {batches.length} tutkimuserää · {batches.reduce((n, batch) => n + batch.companies.length, 0)} yritysriviä
        </p>
        <p className="text-xs text-muted-foreground">Enintään 100 uusinta omaa tutkimustehtävää.</p>
      </section>
      {batches.length === 0 && (
        <ViewState kind="empty" title="Ei omia tutkimuseriä" description="Sinulle ei ole osoitettu tutkimuslistaa." />
      )}
      {batches.map((batch) => (
        <section key={batch.day + ":" + batch.batch} className="ghds-panel min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{formatDay(batch.day)} · Erä {batch.batch}</h2>
            <span className="text-sm text-muted-foreground">Tehtävä: {statusLabels[batch.status]}</span>
          </div>
          {batch.companies.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ei näytettäviä yritysrivejä.</p>
          ) : (
            <ul className="divide-y">
              {batch.companies.map((company) => (
                <li key={company.businessId} className="flex flex-wrap items-start justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="break-words font-medium">{company.name}</p>
                    <p className="text-sm text-muted-foreground">Y-tunnus: {company.businessId}</p>
                  </div>
                  <span className="rounded-md border px-2 py-1 text-xs">
                    {company.phoneCandidate ? "Puhelinehdokas – tarkista" : "Puhelintieto puuttuu"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
