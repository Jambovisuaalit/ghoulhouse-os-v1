import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader, ViewState } from "@/components/ghoulhouse/patterns";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/authorization.server";
import { searchSales } from "@/lib/workspace/sales-data";
import { workspaceContext } from "@/lib/workspace/server";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  await requirePermission(context.client, context.active.id, "sales.read").catch(() => redirect("/403"));
  const query = await searchParams;
  const term = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const results = await searchSales(context.client, context.active.id, term);
  return (
    <>
      <PageHeader
        title="Hae työtilasta"
        description="Haku nykyisen organisaation yrityksistä, kontakteista, myyntitehtävistä ja tarjouksista. Tuloksia rajataan tietokannan käyttöoikeuksilla."
      />
      <search aria-label="Tietuehaku">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-0 flex-1 flex-col gap-2" htmlFor="record-search">
            Hakusana
            <input
              id="record-search"
              name="q"
              type="search"
              minLength={2}
              maxLength={100}
              defaultValue={term}
              required
              className="min-h-11 rounded-md border px-3"
            />
          </label>
          <Button type="submit" className="min-h-11">
            Hae
          </Button>
        </form>
      </search>
      {term.length < 2 ? (
        <ViewState
          kind="empty"
          title="Mitä etsit?"
          description="Kirjoita vähintään kaksi merkkiä. Haku ei palauta muiden organisaatioiden tietoja."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {results.map((group) => (
            <section key={group.label} className="ghds-panel flex flex-col gap-3">
              <h2 className="text-base font-semibold">{group.label}</h2>
              {!group.available ? (
                <p role="alert">Tietolähdettä ei voitu ladata. Hae uudelleen hetken kuluttua.</p>
              ) : (
                <>
                  {!group.rows.length && <p>Ei hakutuloksia.</p>}
                  <ul className="divide-y">
                    {group.rows.map((row) => (
                      <li key={row.id}>
                        <Link href={row.href} className="inline-flex min-h-11 items-center underline">
                          {row.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {group.rows.length === 20 && (
                <p className="text-muted-foreground text-xs">Näytetään ensimmäiset 20 tulosta. Tarkenna hakua.</p>
              )}
            </section>
          ))}
        </div>
      )}
      <p className="text-muted-foreground text-sm">
        Projektihaku ei ole käytettävissä ennen projektitietolähteen kytkentää.
      </p>
    </>
  );
}
