import Link from "next/link";
import { redirect } from "next/navigation";

import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import { workspaceContext } from "@/lib/workspace/server";

const sourceSchema = z.object({
  id: z.uuid(),
  offer_id: z.uuid(),
  offer_version: z.number(),
  purpose: z.string(),
  evidence_type: z.string(),
  approver_name: z.string(),
  approver_position: z.string(),
  occurred_at: z.string(),
  inspected_at: z.string(),
  expires_at: z.string(),
  source_ref: z.string(),
  content_sha256: z.string(),
  service_scope: z.string(),
  contract_months: z.number(),
});
export default async function EvidencePage({
  searchParams,
}: {
  searchParams: Promise<{ opportunity?: string; saved?: string }>;
}) {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active.id;
  await requirePermission(context.client, org, "sales.read").catch(() => redirect("/403"));
  const manager = await requirePermission(context.client, org, "management.write").then(
    () => true,
    () => false,
  );
  const params = await searchParams;
  const opportunity = z.uuid().safeParse(params.opportunity);
  if (!opportunity.success)
    return (
      <section>
        <h1>Kaupallinen näyttö</h1>
        <p>Valitse myyntimahdollisuus myyntiputkesta. Näyttö koskee aina yhtä täsmällistä tarjousversiota.</p>
        <Link href="/workspace/sales/kanban">Myyntiputkeen</Link>
      </section>
    );
  const id = opportunity.data;
  const result = await context.client
    .from("commercial_evidence_sources")
    .select(
      "id,offer_id,offer_version,purpose,evidence_type,approver_name,approver_position,occurred_at,inspected_at,expires_at,source_ref,content_sha256,service_scope,contract_months",
    )
    .eq("organization_id", org)
    .eq("opportunity_id", id)
    .order("inspected_at", { ascending: false })
    .limit(100);
  const parsed = z.array(sourceSchema).safeParse(result.data);
  if (result.error || !parsed.success)
    return (
      <section>
        <h1>Kaupallinen näyttö</h1>
        <p role="alert">
          Näytön tietokantavalmiutta ei voitu varmentaa. PROPOSAL/WON-siirtymää ei avata puuttuvan näytön vuoksi.
        </p>
      </section>
    );
  const [proposal, won] = await Promise.all(
    ["proposal", "won"].map((phase) =>
      context.client.rpc("gh_commercial_gate", { p_org: org, p_opportunity: id, p_phase: phase }),
    ),
  );
  const events = await context.client
    .from("commercial_evidence_events")
    .select("source_id,event,recorded_at")
    .eq("organization_id", org)
    .order("recorded_at", { ascending: false })
    .limit(500);
  return (
    <section className="flex flex-col gap-5">
      <h1>Toimitus- ja hyväksyntänäyttö</h1>
      <p>
        Sisäinen hyväksyntä, toimitus asiakkaalle, asiakkaan hyväksyntä, sopimusluonnos, sopimuksen voimaantulo,
        laskutus ja maksu ovat eri tapahtumia. WON ei ole maksettu lasku eikä kirjanpidollinen liikevaihto.
      </p>
      <p role="status">
        PROPOSAL:{" "}
        {!proposal.error && proposal.data === true ? "Portti täyttyy" : "Näyttö puuttuu tai sitä ei voitu varmentaa"}.
        WON:{" "}
        {!won.error && won.data === true ? "Portti täyttyy" : "Asiakkaan näyttö puuttuu tai sitä ei voitu varmentaa"}.
      </p>
      {params.saved === "true" && <p role="status">Tapahtuma tallennettiin.</p>}
      <p>
        Lähde rekisteröidään erillisessä valtuutetussa lähdetarkastuksessa alkuperäisen asiakirjan tai
        provider-tapahtuman tutkimisen jälkeen. Pelkkää tyyppivalintaa, URL:ää tai käyttäjän syöttämää tiivistettä ei
        voi lisätä tällä lomakkeella todisteeksi. Riippumaton valtuutettu tarkastaja vahvistaa lähteen erikseen; korjaus
        on uusi lähde/tapahtuma.
      </p>
      {!parsed.data.length && <p>Ei rekisteröityjä lähdetodisteita.</p>}
      {events.error && <p role="alert">Varmennushistoriaa ei voitu ladata.</p>}
      {parsed.data.map((s) => (
        <article className="ghds-panel flex flex-col gap-3" key={s.id}>
          <h2>
            {s.purpose} · tarjousversio {s.offer_version}
          </h2>
          <p>
            Todiste {s.id} · tarjous {s.offer_id}
          </p>
          <p>
            {s.evidence_type} · {s.approver_name} / {s.approver_position}
          </p>
          <p>
            Hyväksyntä-/toimitusaika: {s.occurred_at}. Lähdetarkastus: {s.inspected_at}. Voimassa: {s.expires_at}.
          </p>
          <ul>
            {events.data
              ?.filter((e) => e.source_id === s.id)
              .map((e) => (
                <li key={`${e.source_id}-${e.event}`}>
                  {e.event} · {e.recorded_at}
                </li>
              ))}
          </ul>
          <p className="break-all">Rekisteröity lähdeviite: {s.source_ref}</p>
          <p className="break-all text-xs">Sisältötiiviste: {s.content_sha256}</p>
          <p>
            Palvelusisältö: {s.service_scope}. Sopimuskausi: {s.contract_months} kk.
          </p>
          {manager && (
            <form method="post" action="/workspace/commercial/evidence/save" className="flex flex-col gap-3">
              <input type="hidden" name="opportunity_id" value={id} />
              <input type="hidden" name="source_id" value={s.id} />
              <label>
                Toiminto
                <select name="action" className="block min-h-11 rounded border">
                  <option value="verify">Varmenna lähde</option>
                  <option value="revoke">Mitätöi näyttö</option>
                </select>
              </label>
              <label>
                Tarkistuksen perustelu
                <textarea name="reason" required maxLength={1000} className="block w-full rounded border p-2" />
              </label>
              <label>
                <input type="checkbox" name="reviewed_source" required /> Olen tarkastanut alkuperäisen lähteen,
                valtuudet ja täsmällisen tarjousversion; viite ei yksin ole todiste.
              </label>
              <button type="submit" className="min-h-11 rounded border">
                Tallenna varmennustapahtuma
              </button>
            </form>
          )}
        </article>
      ))}
      {manager && (
        <form method="post" action="/workspace/commercial/evidence/save" className="ghds-panel flex flex-col gap-3">
          <h2>Valmistele tuotantoonluovutustapahtuma</h2>
          <input type="hidden" name="action" value="handoff" />
          <input type="hidden" name="opportunity_id" value={id} />
          <p>
            Ei automaattista tuotannon käynnistystä. Vaatii voimassa olevan asiakkaan hyväksynnän, sopimuksen
            voimaantulon ja ennakkoehtojen erilliset varmennukset sekä aktiivisen tuotantovastuun.
          </p>
          {(
            [
              ["acceptance_source_id", "Asiakkaan hyväksyntänäytön tunniste"],
              ["effective_source_id", "Sopimuksen voimaantulon näytön tunniste"],
              ["prepayment_source_id", "Ennakkomaksuehtojen tarkistuksen tunniste"],
              ["contract_id", "Sopimusluonnoksen tunniste"],
              ["production_owner_id", "Tuotantovastuullisen profiilitunniste"],
              ["start_at", "Palvelun aloitus (ISO-aika aikavyöhykkeellä)"],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              {label}
              <input name={key} required className="block min-h-11 w-full rounded border p-2" />
            </label>
          ))}
          <button type="submit" className="min-h-11 rounded border">
            Valmistele luovutus
          </button>
        </form>
      )}
    </section>
  );
}
