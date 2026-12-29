import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/ghoulhouse/patterns";
import { requirePermission } from "@/lib/auth/authorization.server";
import { loadResearchAssignments, type ResearchRow } from "@/lib/research/assignments";
import { workspaceContext } from "@/lib/workspace/server";

const field = "w-full rounded-md border bg-background p-3 min-h-11";
const companyStatus: Record<ResearchRow["crm_status"], string> = {
  OK: "CRM:n historiatila OK – ei soittolupa",
  HOLD: "Aiempi historia / avoin selvitys",
  ESTO: "Kontaktointi estetty",
  EPÄSELVÄ: "Tarkistettava",
};
const resultLabel = { pending: "Varmennus kesken", evidence: "Lähdehavainto", blocker: "Selvitettävä este" };
function safeWebsite(domain: string) {
  return /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(domain) ? `https://${domain}` : null;
}

function ResearchCard({ row, editable, mine }: { row: ResearchRow; editable: boolean; mine: boolean }) {
  const website = safeWebsite(row.website_domain);
  return (
    <article className="rounded-xl border bg-card p-4 min-w-0 space-y-3" aria-label={row.company_name}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">
            Kohde {row.position} · Erä {row.batch_no}
            {mine ? "" : " · Tiimin tutkimus"}
          </p>
          <h2 className="text-lg font-semibold break-words">{row.company_name}</h2>
          <p className="text-sm text-muted-foreground">
            {row.business_id} · {row.municipality || "Paikka tarkistettava"}
          </p>
        </div>
        <span className="rounded-full border px-3 py-1 text-xs font-medium">
          {row.state === "submitted" ? "Luovutettu tarkistettavaksi" : "Tutkimuksessa"}
        </span>
      </div>
      <dl className="grid gap-2 sm:grid-cols-2 text-sm">
        <div>
          <dt className="text-muted-foreground">Kirjattu toimiala</dt>
          <dd>{row.industry === "remodeling" ? "Remontointi" : row.industry === "other" ? "Muu" : "Varmistamatta"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Kirjattu henkilöstö</dt>
          <dd>
            {row.employees ?? "Varmistamatta"} {row.employees !== null ? "hlö" : ""}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Verkkosivu (kirjattu)</dt>
          <dd className="break-all">
            {website ? (
              <a href={website} target="_blank" rel="noopener noreferrer" className="underline">
                {row.website_domain}
              </a>
            ) : (
              "Etsi julkinen lähde"
            )}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Kontaktointitila</dt>
          <dd>{companyStatus[row.crm_status]}</dd>
        </div>
      </dl>
      {editable && row.state === "open" ? (
        <details className="rounded-lg border p-3">
          <summary className="cursor-pointer min-h-11 flex items-center font-semibold">Kirjaa tutkimushavainto</summary>
          <form action="/workspace/research/save" method="post" className="space-y-3 pt-2">
            <input type="hidden" name="id" value={row.id} />
            <input type="hidden" name="revision" value={row.revision} />
            <label className="block text-sm font-medium">
              Julkinen lähdeosoite (HTTPS)
              <input
                name="source_url"
                className={field}
                type="url"
                maxLength={1000}
                defaultValue={row.source_url}
                placeholder="https://..."
              />
            </label>
            <label className="block text-sm font-medium">
              Havainto: identiteetti, palvelu, alue ja henkilöstö
              <textarea
                rows={4}
                name="finding"
                className={field}
                maxLength={2000}
                defaultValue={row.finding}
                placeholder="Mitä julkisesta lähteestä löytyi? Mikä on epäselvää?"
              />
            </label>
            <label className="block text-sm font-medium">
              Julkinen yritysyhteystieto ja lähde (valinnainen)
              <textarea
                name="contact_hint"
                className={field}
                rows={2}
                maxLength={500}
                defaultValue={row.contact_hint}
                placeholder="Yleinen yritysnumero/sähköposti. Ei yksityisiä yhteystietoja."
              />
            </label>
            <label className="block text-sm font-medium">
              Tutkimushavainnon tyyppi
              <select name="assessment" className={field} defaultValue={row.assessment}>
                <option value="pending">Kesken</option>
                <option value="evidence">Lähdehavainto löytyi</option>
                <option value="blocker">Puutteita tai ristiriita</option>
              </select>
            </label>
            <p className="text-xs text-muted-foreground">
              Luovuttaminen ei hyväksy kontaktointia. Jami tarkistaa historiat, estot ja vapautuksen CRM:ssä.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="submit" name="action" value="draft" className="gh-secondary-action">
                Tallenna luonnos
              </button>
              <button type="submit" name="action" value="submit" className="gh-primary-action">
                Luovuta tarkistettavaksi
              </button>
            </div>
          </form>
        </details>
      ) : (
        <div className="rounded-lg border p-3 space-y-2 text-sm">
          <p className="font-medium">{resultLabel[row.assessment]}</p>
          <p className="whitespace-pre-wrap break-words">{row.finding || "Ei vielä kirjattua havaintoa."}</p>
          {row.source_url && <p className="break-all">Lähde: {row.source_url}</p>}
          {row.contact_hint && (
            <p className="whitespace-pre-wrap break-words">Yhteystietoehdokas: {row.contact_hint}</p>
          )}
        </div>
      )}
    </article>
  );
}

export default async function ResearchPage({
  searchParams,
}: {
  searchParams: Promise<{ batch?: string; saved?: string }>;
}) {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active.id;
  const user = context.userId;
  const [read, write, sales] = await Promise.all(
    (["management.read", "management.write", "sales.read"] as const).map((permission) =>
      requirePermission(context.client, org, permission).then(
        (identity) => identity.userId === user,
        () => false,
      ),
    ),
  );
  if (!read) redirect("/403");
  const manager = write && sales;
  const params = await searchParams;
  const rows = await loadResearchAssignments(context.client, org, user, manager).catch(() => null);
  const title = manager ? "CRM-tutkimus ja luovutukset" : "Oma tutkimusjono";
  if (!rows)
    return (
      <section className="space-y-4">
        <PageHeader title={title} />
        <p role="alert">Tutkimusjonoa ei voitu varmentaa. Päivitä näkymä tai ota yhteys ylläpitoon.</p>
      </section>
    );
  const batches = [...new Set(rows.map((r) => r.batch_no))];
  const requested = Number(params.batch ?? 0);
  const batch = batches.includes(requested)
    ? requested
    : (batches.find((b) => rows.some((r) => r.batch_no === b && r.state === "open")) ?? batches[0]);
  const shown = rows.filter((r) => r.batch_no === batch);
  const totalDone = rows.filter((r) => r.state === "submitted").length;
  return (
    <section className="space-y-5 min-w-0">
      <PageHeader
        title={title}
        description={
          manager ? "Tarkista tiimin luovuttamat lähdehavainnot." : "Tarkista vain sinulle osoitetut yritykset."
        }
      />
      <div className="rounded-xl border bg-muted/40 p-4 space-y-2">
        <p className="font-semibold">Tutkimus, ei kontaktointilupa</p>
        <p className="text-sm">
          Tarkista yritys, palvelut, alue, henkilöstö ja julkinen yhteystieto. Kirjaa lähde ja havainnot tai puutteet.
          Johto tarkistaa historiat ja estot erikseen. Tämä näkymä ei lähetä viestejä eikä muuta CRM:n lupia.
        </p>
        <Link href="/workspace" className="inline-flex min-h-11 items-center underline text-sm">
          Palaa omaan työpöytään
        </Link>
      </div>
      {params.saved === "1" && (
        <p role="status" className="rounded-lg border p-3">
          Tallennus käsitelty. Tarkista kohteen uusi tila alta.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border p-4">
          <p className="text-sm text-muted-foreground">Osoitetut tutkimuskohteet</p>
          <p className="text-2xl font-semibold">{rows.length}</p>
        </div>
        <div className="rounded-xl border p-4">
          <p className="text-sm text-muted-foreground">Luovutettu / yhteensä</p>
          <p className="text-2xl font-semibold">
            {totalDone} / {rows.length}
          </p>
        </div>
      </div>
      {batches.length > 0 && (
        <nav className="flex flex-wrap gap-2" aria-label="Tutkimuserät">
          {batches.map((b) => {
            const count = rows.filter((r) => r.batch_no === b).length;
            const done = rows.filter((r) => r.batch_no === b && r.state === "submitted").length;
            return (
              <Link
                key={b}
                href={`/workspace/research?batch=${b}`}
                aria-current={batch === b ? "page" : undefined}
                className={batch === b ? "gh-primary-action" : "gh-secondary-action"}
              >
                Erä {b} ({done}/{count})
              </Link>
            );
          })}
        </nav>
      )}
      {rows.length === 0 && <p>Ei osoitettuja tutkimuskohteita. Pyydä tarvittaessa uusi tehtävä johdolta.</p>}
      {shown.length > 0 && (
        <div className="grid gap-3 xl:grid-cols-2">
          {shown.map((row) => (
            <ResearchCard
              key={row.id}
              row={row}
              mine={row.assigned_to === user}
              editable={write && row.assigned_to === user}
            />
          ))}
        </div>
      )}
    </section>
  );
}
