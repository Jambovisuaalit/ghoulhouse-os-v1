import Link from "next/link";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { StatusBadge, ViewState } from "@/components/ghoulhouse/patterns";
import { intakeBucket, intakeBuckets, intakeFields, intakeRow, intakeSnapshot } from "@/lib/crm/intake";

const field = "bg-background block min-h-11 w-full rounded-md border px-3";
export async function IntakeResearch({
  client,
  org,
  query,
  canVerify,
  suppression = false,
}: {
  client: SupabaseClient;
  org: string;
  query: { bucket?: string; intake?: string; q?: string; page?: string };
  canVerify: boolean;
  suppression?: boolean;
}) {
  try {
    const selectedBucket = intakeBucket.safeParse(query.bucket);
    const defaultBucket = suppression ? "blocked" : "verify";
    const bucket = selectedBucket.success ? selectedBucket.data : defaultBucket;
    const page = Math.max(0, Math.min(10000, Number.parseInt(query.page ?? "0", 10) || 0));
    const term = (query.q ?? "")
      .trim()
      .slice(0, 100)
      .replace(/[%_\\]/g, "");
    const root = suppression ? "/workspace/crm/suppression" : "/workspace/crm/research";
    const href = (extra: Record<string, string>) => `${root}?${new URLSearchParams({ bucket, q: term, ...extra })}`;
    const counts = await Promise.all(
      Object.keys(intakeBuckets).map(async (key) => {
        const r = await client
          .from("crm_intake_research")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", org)
          .eq("bucket", key);
        if (r.error || r.count === null) throw Error("Intake unavailable");
        return { key: key as keyof typeof intakeBuckets, count: r.count };
      }),
    );
    const request = client
      .from("crm_intake_research")
      .select(intakeFields, { count: "exact" })
      .eq("organization_id", org)
      .eq("bucket", bucket);
    if (term) request.ilike("name", `%${term}%`);
    const result = await request
      .order("name")
      .order("id")
      .range(page * 50, page * 50 + 49);
    if (result.error || result.count === null) throw Error("Intake unavailable");
    const rows = z.array(intakeRow).parse(result.data);
    const chosen = rows.find((row) => row.id === query.intake);
    return (
      <div className="flex flex-col gap-5">
        <p>
          Lähderivi ei ole kontaktointilupa. Yritysidentiteetti muodostetaan erillisestä tarkastetusta lähteestä; ICP,
          estot ja myyntihyväksyntä tarkistetaan myöhemmin.
        </p>
        <nav aria-label="Tutkimusjonon ryhmät" className="flex flex-wrap gap-3">
          {counts.map((c) => (
            <Link
              key={c.key}
              className="inline-flex min-h-11 items-center underline"
              aria-current={bucket === c.key ? "page" : undefined}
              href={href({ bucket: c.key, page: "0" })}
            >
              {intakeBuckets[c.key]} ({c.count})
            </Link>
          ))}
        </nav>
        <form method="get" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="bucket" value={bucket} />
          <label>
            Hae lähderivin nimellä
            <input name="q" defaultValue={term} maxLength={100} className={field} />
          </label>
          <button type="submit" className="min-h-11 rounded-md border px-3">
            Hae lähderivit
          </button>
        </form>
        <p>
          {result.count} lähderiviä tässä ryhmässä. Enintään 50 rivin sivu. Ryhmien kokonaismäärät eivät rajaudu
          nimihakuun.
        </p>
        {!rows.length && <p role="status">Tässä ryhmässä ei ole hakua vastaavia lähderivejä.</p>}
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <li key={row.id} className="rounded-lg border p-4">
              <h2 className="font-semibold">{row.name}</h2>
              <StatusBadge tone={row.bucket === "blocked" ? "danger" : "neutral"}>
                {intakeBuckets[row.bucket]}
              </StatusBadge>
              <p>
                {row.business_id ?? "Y-tunnus puuttuu"} · {row.domain || "Verkkotunnus puuttuu"}
              </p>
              <p className="text-sm">
                Lähderivin tunniste: {row.id}.{" "}
                {row.source_kind === "suppression" ? "Estoaineisto" : "Prospektiaineisto"}. Lähdetunnus tai nimi ei
                yksin todista yritystä.
              </p>
              {row.linked_company_id && (
                <Link
                  className="inline-flex min-h-11 items-center underline"
                  href={`/workspace/crm/company?id=${row.linked_company_id}`}
                >
                  Avaa yritysrekisterin tietue
                </Link>
              )}
              {!row.linked_company_id && row.bucket !== "blocked" && canVerify && (
                <Link
                  className="inline-flex min-h-11 items-center underline"
                  href={href({ page: String(page), intake: row.id })}
                >
                  Tarkasta yritysidentiteetti
                </Link>
              )}
              {row.bucket === "blocked" && (
                <p>
                  Identiteetin muodostaminen on estetty tässä työnkulussa. Selvitä esto erillisessä valtuutetussa
                  menettelyssä.
                </p>
              )}
            </li>
          ))}
        </ul>
        {chosen && canVerify && chosen.bucket !== "blocked" && !chosen.linked_company_id && (
          <section className="rounded-lg border p-4" aria-labelledby="identity-review-heading">
            <h2 id="identity-review-heading">Yritysidentiteetin lähdetarkastus: {chosen.name}</h2>
            <p>
              Tarkista Y-tunnus ja virallinen nimi alkuperäisestä luotettavasta aineistosta. Tämä on valtuutetun
              käyttäjän dokumentoima tarkastus, ei automaattinen viranomaisvarmennus. Raakaa lähdeaineistoa ei avata tai
              kopioida tähän.
            </p>
            <form
              action="/workspace/crm/intake/save"
              method="post"
              className="flex max-w-xl flex-col gap-3"
              aria-label="Varmennettu yritysidentiteetti"
            >
              <input type="hidden" name="intake_id" value={chosen.id} />
              <input type="hidden" name="expected" value={JSON.stringify(intakeSnapshot(chosen))} />
              <label>
                Varmennettu Y-tunnus
                <input
                  name="business_id"
                  defaultValue={chosen.business_id ?? ""}
                  required
                  maxLength={9}
                  className={field}
                />
              </label>
              <label>
                Varmennettu virallinen nimi
                <input name="official_name" required maxLength={200} className={field} />
              </label>
              <label>
                Tarkastetun lähteen yksityinen dokumenttiviite
                <input name="source_ref" required minLength={8} maxLength={500} className={field} />
              </label>
              <p className="text-sm">
                Käytä esimerkiksi sisäistä asiakirjatunnistetta. Ei kirjautumisavaimia, henkilötietokopioita tai
                allekirjoitettuja URL-osoitteita.
              </p>
              <label>
                Tarkastuksen perustelu
                <textarea name="review_note" required minLength={10} maxLength={1000} className={field} />
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" name="attested" required />
                Vahvistan tarkistaneeni Y-tunnuksen, virallisen nimen ja lähderivin yhteyden alkuperäisestä aineistosta.
              </label>
              <p>
                Olemassa oleva yritys ratkaistaan vain saman organisaation Y-tunnuksella. Ristiriitainen nimi tai esto
                hylkää koko tallennuksen. Uusi yritys jää tarkistettavaksi ilman vastuuhenkilöä tai myyntihyväksyntää.
              </p>
              <button type="submit" className="min-h-11 rounded-md border px-4">
                Muodosta tai linkitä varmennettu yritysidentiteetti
              </button>
            </form>
          </section>
        )}
        {!canVerify && (
          <p>
            Yritysidentiteetin muodostaminen edellyttää myynnin luku- ja luontioikeutta sekä johdon tarkastusoikeutta.
          </p>
        )}
        <nav aria-label="Tutkimusjonon sivutus" className="flex items-center gap-4">
          {page > 0 && <Link href={href({ page: String(page - 1) })}>Edellinen</Link>}
          <span>Sivu {page + 1}</span>
          {(page + 1) * 50 < result.count && <Link href={href({ page: String(page + 1) })}>Seuraava</Link>}
        </nav>
      </div>
    );
  } catch {
    return (
      <ViewState
        kind="error"
        title="Tutkimusjonoa ei voitu ladata"
        description="Lähdetietopalvelua tai käyttöoikeutta ei voitu varmentaa. Tämä ei tarkoita, että jono olisi tyhjä. Mitään tallennusta ei tehty."
        action={
          <Link href={suppression ? "/workspace/crm/suppression" : "/workspace/crm/research"}>Yritä uudelleen</Link>
        }
      />
    );
  }
}
