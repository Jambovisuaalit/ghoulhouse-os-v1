import type { ReactNode } from "react";

import Link from "next/link";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import {
  contractEventRow,
  contractLabels,
  contractStatusRow,
  evidenceLabels,
  nextContractStatus,
} from "@/lib/commercial/contract-lifecycle";
import { contractReference } from "@/lib/commercial/contract-reference";
import { money } from "@/lib/commercial/persistence";
import { dateTime } from "@/lib/workspace/sales-data";

import { CatalogEditor } from "./catalog-editor";
import { OfferBuilder } from "./offer-builder";
import { SignatureTimeFields } from "./signature-time-fields";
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
  preferredCompany,
  preferredOpportunity,
}: {
  client: SupabaseClient;
  org: string;
  userId: string;
  section: string;
  manager: boolean;
  create: boolean;
  preferredCompany?: string;
  preferredOpportunity?: string;
}) {
  let eligible = client
    .from("crm_active_opportunities")
    .select("id,title,company_id")
    .eq("organization_id", org)
    .eq("assigned_to", userId);
  if (preferredCompany) eligible = eligible.eq("company_id", preferredCompany);
  if (preferredOpportunity) eligible = eligible.eq("id", preferredOpportunity);
  const [catalogs, products, releases, offers, approvals, contracts, opportunities, activePointer] = await Promise.all([
    client
      .from("commercial_catalog_versions")
      .select("id,code,version,terms")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(100),
    client
      .from("commercial_products")
      .select("id,catalog_id,code,name,description,unit,net_unit_cents,tax_basis_points")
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
      .from("commercial_contract_status")
      .select("id,offer_id,company_id,created_at,status,changed_at")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(100),
    eligible.limit(100),
    client.rpc("gh_commercial_active_catalog_ids", { p_org: org }),
  ]);
  if ([catalogs, products, releases, offers, approvals, contracts, opportunities].some((r) => r.error))
    return (
      <section role="alert">
        <h2>Tietopalvelua ei voitu varmentaa</h2>
        <p>Kaupallista tietolähdettä tai käyttöoikeutta ei voitu varmentaa. Mitään tallennusta ei vahvistettu.</p>
      </section>
    );
  const published = new Set((releases.data ?? []).map((r) => r.catalog_id));
  const pointer = z
    .array(z.object({ catalog_id: z.uuid(), code: z.string(), version: z.number().int() }))
    .safeParse(activePointer.data);
  const catalogListComplete =
    !activePointer.error &&
    pointer.success &&
    catalogs.data?.length !== 100 &&
    releases.data?.length !== 100 &&
    products.data?.length !== 500;
  const activeCatalogs =
    catalogListComplete && pointer.success
      ? (catalogs.data ?? []).filter(
          (c) =>
            published.has(c.id) &&
            pointer.data.some((a) => a.catalog_id === c.id && a.code === c.code && a.version === c.version),
        )
      : [];
  const activeVerified = catalogListComplete && pointer.success && pointer.data.length === activeCatalogs.length;
  const activeIds = new Set(activeVerified ? activeCatalogs.map((catalog) => catalog.id) : []);
  const catalogStatus = (id: string) => {
    if (activeIds.has(id)) return "Hyväksytty ja aktiivinen";
    if (!published.has(id)) return "Luonnos, ei käytettävissä tarjouksiin";
    if (!activeVerified) return "Hyväksytty; aktiivista versiota ei voitu varmentaa";
    return "Korvattu ja lukittu (historia)";
  };
  const companyIds = [
    ...new Set([
      ...(opportunities.data ?? []).map((o) => o.company_id as string),
      ...(contracts.data ?? []).map((c) => c.company_id as string),
    ]),
  ];
  const customers =
    ["generator", "contracts", "contract"].includes(section) && companyIds.length
      ? await client.from("crm_companies").select("id,name,business_id").eq("organization_id", org).in("id", companyIds)
      : null;
  const customerRows = z
    .array(z.object({ id: z.uuid(), name: z.string(), business_id: z.string() }))
    .safeParse(customers?.data ?? []);
  const customerMap = new Map(
    !customers?.error && customerRows.success ? customerRows.data.map((row) => [row.id, row]) : [],
  );
  const offerOpportunities = (opportunities.data ?? []).flatMap((o) => {
    const company = customerMap.get(o.company_id);
    return company
      ? [
          {
            id: o.id,
            title: o.title,
            company_id: o.company_id,
            companyName: company.name,
            businessId: company.business_id,
          },
        ]
      : [];
  });
  const contractRows = contractStatusRow.array().safeParse(contracts.data);
  const contractIds = contractRows.success ? contractRows.data.map((row) => row.id) : [];
  const history =
    ["contracts", "contract"].includes(section) && contractIds.length
      ? await client
          .from("commercial_contract_events")
          .select("id,contract_id,status,evidence_reference,evidence_note,changed_at")
          .eq("organization_id", org)
          .in("contract_id", contractIds)
          .order("changed_at", { ascending: false })
          .limit(500)
      : null;
  const historyRows = contractEventRow.array().safeParse(history?.data ?? []);
  const signatures =
    ["contracts", "contract"].includes(section) && contractIds.length
      ? await client
          .from("commercial_contract_signatures")
          .select("contract_id,signed_at,evidence_reference")
          .eq("organization_id", org)
          .in("contract_id", contractIds)
      : null;
  const signatureRows = z
    .array(z.object({ contract_id: z.uuid(), signed_at: z.string(), evidence_reference: z.url() }))
    .safeParse(signatures?.data ?? []);

  return (
    <div className="flex flex-col gap-6">
      <p role="status">
        Pysyvä kaupallinen työtila. Listat enintään 100 asiakirjaa/katalogia, 500 tuotetta. Sisäinen hyväksyntä ei ole
        asiakkaan hyväksyntä. Allekirjoitus varmennetaan erillisestä todisteesta.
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
                      {p.description && <p className="text-sm">{p.description}</p>}
                    </li>
                  ))}
              </ul>
              {manager &&
                activeVerified &&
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
      {!activeVerified && (
        <p role="alert">Aktiivista katalogiversiota ei voitu varmentaa. Uusien tarjousten luonti on lukittu.</p>
      )}
      {section === "generator" && create && (
        <OfferBuilder
          catalogs={activeVerified ? activeCatalogs : []}
          products={products.data ?? []}
          opportunities={offerOpportunities}
          prefill={Boolean(preferredCompany ?? preferredOpportunity)}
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
          <h2 className="text-xl font-semibold">Sopimukset ja tilahistoria</h2>
          <p>
            Asiakkaan kirjallinen hyväksyntä on erillinen johdon tarjoushyväksynnästä. Tilamerkintä ei itsessään
            tarkoita allekirjoitusta.
          </p>
          {!contractRows.success ? (
            <p role="alert">Sopimusten tilaa ei voitu varmentaa.</p>
          ) : contractRows.data.length === 0 ? (
            <p>Ei sopimusluonnoksia.</p>
          ) : (
            contractRows.data.map((c) => {
              const next = nextContractStatus[c.status];
              const signature =
                signatureRows.success && !signatures?.error
                  ? signatureRows.data.find((entry) => entry.contract_id === c.id)
                  : undefined;
              const signatureAvailable = signatureRows.success && !signatures?.error;
              const events =
                historyRows.success && !history?.error ? historyRows.data.filter((e) => e.contract_id === c.id) : null;
              return (
                <article className="space-y-3 rounded-lg border p-4 break-words" key={c.id}>
                  <h3 className="text-lg font-semibold">
                    {customerMap.get(c.company_id)?.name ?? "Asiakkaan nimi ei saatavilla"}
                  </h3>
                  <p className="font-medium break-all">{contractReference(c.id)}</p>
                  <p className="text-muted-foreground text-sm">Luotu {dateTime(c.created_at)}</p>
                  <p>
                    Tila: <strong>{contractLabels[c.status]}</strong> · {dateTime(c.changed_at)}
                  </p>
                  <p>
                    Lähdetarjous:{" "}
                    {offers.data?.find((offer) => offer.id === c.offer_id)?.title ?? "Tarjouksen nimi ei saatavilla"}
                  </p>
                  <details className="text-muted-foreground text-xs">
                    <summary className="min-h-11 cursor-pointer">Tekniset tunnisteet ja PDF-viite</summary>
                    <p className="break-all">Sopimus: {c.id}</p>
                    <p className="break-all">Lähdetarjous: {c.offer_id}</p>
                    <p>SOP-viite on työtilan pysyvä viite. Alkuperäinen PDF käyttää teknistä tunnistetta eikä muutu.</p>
                  </details>
                  <Link className="underline" href={`/workspace/crm/company?id=${c.company_id}`}>
                    Yrityskortti
                  </Link>
                  <a className="block underline" href={`/workspace/commercial/pdf?kind=contract&id=${c.id}`}>
                    Lataa sopimusluonnos-PDF
                  </a>
                  <p className="text-muted-foreground text-sm">
                    {signature
                      ? `Allekirjoitus varmennettu: ${dateTime(signature.signed_at)}`
                      : signatureAvailable
                        ? "Allekirjoitusta ei ole varmennettu."
                        : "Allekirjoitustieto ei ole saatavilla."}{" "}
                    Alkuperäinen PDF säilyy muuttumattomana.
                  </p>
                  {signature && (
                    <a
                      className="break-all underline"
                      href={signature.evidence_reference}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Allekirjoituksen todenne
                    </a>
                  )}
                  {manager &&
                    signatureAvailable &&
                    !signature &&
                    ["accepted", "active", "ended"].includes(c.status) && (
                      <Form action="contract-signature" label="Varmenna allekirjoitus">
                        <input type="hidden" name="contract_id" value={c.id} />
                        <SignatureTimeFields />
                        <label className="block">
                          Allekirjoitetun asiakirjan HTTPS-todenne
                          <input name="evidence_reference" type="url" maxLength={1000} required className={input} />
                        </label>
                        <label className="flex items-center gap-2">
                          <input name="verified" type="checkbox" required /> Olen tarkastanut todennettavan osapuolten
                          allekirjoituksen, en pelkkää sisäistä hyväksyntää.
                        </label>
                      </Form>
                    )}
                  <details>
                    <summary>Tilamuutosten todennehistoria</summary>
                    <p>Luotu {dateTime(c.created_at)} (luonnos)</p>
                    {events === null ? (
                      <p>Tilahistoria ei saatavilla.</p>
                    ) : (
                      events.map((event) => (
                        <div key={event.id}>
                          <p>
                            {contractLabels[event.status]} · {dateTime(event.changed_at)} · {event.evidence_note}
                          </p>
                          <a
                            className="break-all underline"
                            href={event.evidence_reference}
                            rel="noreferrer"
                            target="_blank"
                          >
                            Todennelinkki (johdon kirjaama)
                          </a>
                        </div>
                      ))
                    )}
                  </details>
                  {manager && next && events !== null && (
                    <Form action="contract-status" label={`Kirjaa tila: ${contractLabels[next]}`}>
                      <input type="hidden" name="contract_id" value={c.id} />
                      <input type="hidden" name="status" value={next} />
                      <label className="block">
                        {evidenceLabels[next]} (HTTPS-linkki)
                        <input
                          name="evidence_reference"
                          type="url"
                          required
                          maxLength={1000}
                          className="block min-h-11 w-full rounded-md border px-3"
                        />
                      </label>
                      <label className="block">
                        Todenteen kuvaus
                        <input
                          name="evidence_note"
                          required
                          maxLength={1000}
                          className="block min-h-11 w-full rounded-md border px-3"
                        />
                      </label>
                      <label className="flex items-center gap-2">
                        <input type="checkbox" name="verified" required /> Olen tarkastanut todisteen itse. En merkitse
                        vahvistamatonta tietoa hyväksytyksi.
                      </label>
                    </Form>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}
    </div>
  );
}
