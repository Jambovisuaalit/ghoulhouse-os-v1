import type { ReactNode } from "react";

import type { SupabaseClient } from "@supabase/supabase-js";

import { money } from "@/lib/commercial/persistence";

import { CatalogEditor } from "./catalog-editor";
import { OfferBuilder } from "./offer-builder";
import { randomUUID } from "node:crypto";

const input = "bg-background block min-h-11 w-full rounded-md border px-3";
function Form({
  action,
  label,
  children,
  disabled = false,
}: {
  action: string;
  label: string;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <form
      action="/workspace/commercial/save"
      method="post"
      aria-label={label}
      className="flex flex-col gap-3 rounded-lg border p-4"
    >
      <input type="hidden" name="action" value={action} />
      {children}
      <button className="min-h-11 rounded-md border px-4" type="submit" disabled={disabled}>
        {label}
      </button>
    </form>
  );
}
export async function PersistentCommercial({
  client,
  org,
  userId,
  section,
  manager,
  create,
}: {
  client: SupabaseClient;
  org: string;
  userId: string;
  section: string;
  manager: boolean;
  create: boolean;
}) {
  const [catalogs, products, releases, offers, approvals, contracts, opportunities] = await Promise.all([
    client
      .from("commercial_catalog_versions")
      .select("id,code,version,terms")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(100),
    client
      .from("commercial_products")
      .select("id,catalog_id,code,name,unit,net_unit_cents,tax_basis_points")
      .eq("organization_id", org)
      .limit(500),
    client.from("commercial_catalog_releases").select("catalog_id").eq("organization_id", org).limit(100),
    client
      .from("commercial_offers")
      .select("id,company_id,opportunity_id,catalog_id,version,title,created_by,total_cents,created_at")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(100),
    client.from("commercial_offer_approvals").select("offer_id,approved_by").eq("organization_id", org).limit(100),
    client
      .from("commercial_contract_drafts")
      .select("id,offer_id,company_id")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(100),
    client
      .from("crm_active_opportunities")
      .select("id,title,company_id")
      .eq("organization_id", org)
      .eq("assigned_to", userId)
      .limit(100),
  ]);
  if ([catalogs, products, releases, offers, approvals, contracts, opportunities].some((r) => r.error))
    return (
      <section role="alert">
        <h2>Tietopalvelua ei voitu varmentaa</h2>
        <p>Kaupallista tietolähdettä tai käyttöoikeutta ei voitu varmentaa. Mitään tallennusta ei vahvistettu.</p>
      </section>
    );
  const published = new Set((releases.data ?? []).map((r) => r.catalog_id));
  // Fail closed on truncated catalog/release lists: the active version cannot be established.
  const catalogListComplete = catalogs.data?.length !== 100 && releases.data?.length !== 100;
  const activeCatalogs = catalogListComplete
    ? (catalogs.data ?? []).filter(
        (c) =>
          published.has(c.id) &&
          !(catalogs.data ?? []).some(
            (other) => other.code === c.code && other.version > c.version && published.has(other.id),
          ),
      )
    : [];
  const activeIds = new Set(activeCatalogs.map((catalog) => catalog.id));
  const catalogStatus = (id: string) => {
    if (activeIds.has(id)) return "Hyväksytty ja aktiivinen";
    if (!published.has(id)) return "Luonnos, ei käytettävissä tarjouksiin";
    if (!catalogListComplete) return "Hyväksytty; aktiivista versiota ei voitu varmentaa";
    return "Korvattu ja lukittu (historia)";
  };
  return (
    <div className="flex flex-col gap-6">
      <p role="status">
        Pysyvä kaupallinen työtila. Listat enintään 100 asiakirjaa/katalogia, 500 tuotetta. Sisäinen hyväksyntä ei ole
        asiakkaan hyväksyntä. Sopimukset ovat allekirjoittamattomia luonnoksia.
      </p>
      {["catalog", "prices", "product", "services", "templates"].includes(section) && (
        <>
          <h2 className="text-xl font-semibold">Katalogi- ja hinnastoversiot</h2>
          {!catalogs.data?.length && <p>Ei katalogiversioita. Hintoja, ALV-kantoja tai ehtoja ei oleteta.</p>}
          {catalogs.data?.map((c) => (
            <article className="rounded-lg border p-4 break-words" key={c.id}>
              <h3>
                {c.code} / versio {c.version}
              </h3>
              <p>{catalogStatus(c.id)}</p>
              <p>{c.terms}</p>
              <ul>
                {products.data
                  ?.filter((p) => p.catalog_id === c.id)
                  .map((p) => (
                    <li key={p.id}>
                      {p.name} · {money(p.net_unit_cents)} / {p.unit} (ilman ALV) · ALV {p.tax_basis_points / 100} % ·
                      tuotetunniste {p.id}
                    </li>
                  ))}
              </ul>
              {manager &&
                catalogListComplete &&
                !published.has(c.id) &&
                !activeCatalogs.some((active) => active.code === c.code && active.version >= c.version) && (
                  <Form action="release" label="Hyväksy katalogi ja hinnasto">
                    <input type="hidden" name="catalog_id" value={c.id} />
                    <p>Vahvistan tuotteet, hinnat, verokannat ja ehdot tähän versioon.</p>
                  </Form>
                )}
            </article>
          ))}
          {manager && <CatalogEditor />}
        </>
      )}
      {section === "generator" && create && (
        <OfferBuilder
          catalogs={activeCatalogs}
          products={products.data ?? []}
          opportunities={opportunities.data ?? []}
          previousOffers={offers.data ?? []}
          requestId={randomUUID()}
        />
      )}
      {["offers", "approvals", "preview", "compare", "generator"].includes(section) && (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Tarjousversiot</h2>
          {!offers.data?.length && <p>Ei tarjouksia.</p>}
          {offers.data?.map((o) => (
            <article className="rounded-lg border p-4 break-words" key={o.id} id={`offer-${o.id}`}>
              <h3>
                {o.title} / versio {o.version}
              </h3>
              <p>Tunniste: {o.id}</p>
              <p>
                {money(o.total_cents)} sis. ALV ·{" "}
                {approvals.data?.some((a) => a.offer_id === o.id)
                  ? "Sisäisesti hyväksytty"
                  : "Odottaa sisäistä hyväksyntää"}
              </p>
              <a
                className="inline-flex min-h-11 items-center underline"
                href={`/workspace/crm/company?id=${o.company_id}`}
              >
                Yrityskortti
              </a>
              <a
                className="ml-4 inline-flex min-h-11 items-center underline"
                href={`/workspace/commercial/pdf?id=${o.id}`}
              >
                Lataa tarjous-PDF
              </a>
              {manager && o.created_by !== userId && !approvals.data?.some((a) => a.offer_id === o.id) && (
                <Form action="approve" label="Hyväksy tarjousversio">
                  <input type="hidden" name="offer_id" value={o.id} />
                  <label>
                    Hyväksynnän perustelu
                    <textarea className={input} name="reason" maxLength={1000} required />
                  </label>
                </Form>
              )}
              {manager && approvals.data?.some((a) => a.offer_id === o.id) && (
                <Form action="contract" label="Muodosta sopimusluonnos">
                  <input type="hidden" name="offer_id" value={o.id} />
                  <p>
                    Ei asiakkaan allekirjoitusta tai automaattista asiakkuuden avausta. Vanhentunut tarjous estetään.
                  </p>
                </Form>
              )}
            </article>
          ))}
        </section>
      )}
      {["contracts", "contract"].includes(section) && (
        <section>
          <h2 className="text-xl font-semibold">Sopimusluonnokset</h2>
          {!contracts.data?.length && <p>Ei sopimusluonnoksia.</p>}
          {contracts.data?.map((c) => (
            <article className="rounded-lg border p-4 break-words" key={c.id}>
              <h3>Sopimusluonnos {c.id}</h3>
              <p>Ei allekirjoitettu. Lähdetarjous: {c.offer_id}</p>
              <a className="underline" href={`/workspace/commercial/pdf?kind=contract&id=${c.id}`}>
                Lataa sopimusluonnos-PDF
              </a>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
