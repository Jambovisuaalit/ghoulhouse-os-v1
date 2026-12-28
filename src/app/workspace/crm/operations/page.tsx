import Link from "next/link";
import { redirect } from "next/navigation";

import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import { growthPilotDraft, proposedSalesProcess, prospectStage, prospectTransitions } from "@/lib/crm/operational";
import { workspaceContext } from "@/lib/workspace/server";

function ownerLabel(owner: string | null, current: string) {
  if (owner === current) return "Sinä";
  return owner ? "Organisaation käyttäjä" : "Puuttuu";
}

export default async function OperationsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active.id;
  await requirePermission(context.client, org, "sales.read").catch(() => redirect("/403"));
  const create = await requirePermission(context.client, org, "sales.create").then(
    () => true,
    () => false,
  );
  const update = await requirePermission(context.client, org, "sales.update").then(
    () => true,
    () => false,
  );
  const management = await requirePermission(context.client, org, "management.write").then(
    () => true,
    () => false,
  );
  const result = await context.client
    .from("prospects")
    .select("id,company_id,workflow_stage,assigned_to,next_action")
    .eq("organization_id", org)
    .order("updated_at", { ascending: false })
    .limit(50);
  const rows = z
    .array(
      z.object({
        id: z.uuid(),
        company_id: z.uuid().nullable(),
        workflow_stage: prospectStage,
        assigned_to: z.uuid().nullable(),
        next_action: z.string(),
      }),
    )
    .safeParse(result.data);
  const saved = (await searchParams).saved === "true";
  return (
    <section className="flex flex-col gap-5">
      <h1>Operatiivinen CRM</h1>
      <p>
        Ehdotettu kokonaisprosessi: {proposedSalesProcess.join(" → ")}. Tutkimusvaiheet ovat prospektilla; hyväksynnän
        jälkeiset vaiheet nykyisessä myyntimahdollisuusmallissa. HOLD ja BLOCKED ovat kelpoisuustiloja, eivät
        myyntivaiheita.
      </p>
      <p>
        Kohderyhmä: remonttiala, Uusimaa, 2–10 työntekijää, tyypillinen projekti yli 3 000 euroa ja tunnistettu
        päätöksentekijä. LVI/sähkö ei kuulu aktivointiin. Olemassa oleva ICP ja viisi lähdevarmennusta sekä johdon
        hyväksyntä vaaditaan; tuonti ei anna kontaktointilupaa.
      </p>
      {create && (
        <Link href="/workspace/crm/contact-import" className="underline">
          Yhteyshenkilöiden kuivaharjoittelu ja tuonti
        </Link>
      )}
      {saved && <p role="status">Vaihesiirtymä tallennettiin.</p>}
      {result.error || !rows.success ? (
        <p role="alert">
          Prospektivaiheiden tietokantavalmiutta ei voitu varmentaa. Uusi migraatio on ajamaton eikä nykyisiä tietoja
          muutettu.
        </p>
      ) : (
        rows.data.map((p) => (
          <article key={p.id} className="ghds-panel flex flex-col gap-3">
            <h2>{p.workflow_stage}</h2>
            <Link href={`/workspace/crm/revenue?id=${p.id}`} className="underline">
              Avaa prospektin tutkimus ja varmennukset
            </Link>
            {p.company_id && (
              <Link href={`/workspace/crm/company?id=${p.company_id}`} className="underline">
                Yritysprofiili
              </Link>
            )}
            <p>
              Vastuutus: {ownerLabel(p.assigned_to, context.userId)}. Seuraavaksi: {p.next_action || "Ei määritetty"}
            </p>
            {update && p.assigned_to === context.userId && (
              <form method="post" action="/workspace/crm/operations/save" className="flex flex-col gap-2">
                <input type="hidden" name="prospect_id" value={p.id} />
                <label htmlFor={`stage-${p.id}`}>Seuraava tutkimusvaihe</label>
                <select id={`stage-${p.id}`} name="stage" required defaultValue="" className="min-h-11 rounded border">
                  <option value="" disabled>
                    Valitse sallittu vaihe
                  </option>
                  {prospectTransitions[p.workflow_stage]
                    .filter((s) => s !== "APPROVED" || management)
                    .map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                </select>
                <button type="submit" className="min-h-11 rounded border">
                  Tallenna vaihe
                </button>
              </form>
            )}
            <p className="text-sm">
              APPROVED-merkintä ei korvaa ajantasaista kelpoisuustarkistusta; jokainen kontaktointi tarkistetaan
              uudelleen.
            </p>
          </article>
        ))
      )}
      <section className="ghds-panel flex flex-col gap-3">
        <h2>Growth Pilot — julkaisematon ehdotus v{growthPilotDraft.version}</h2>
        <p>{growthPilotDraft.terms}</p>
        <ul>
          {growthPilotDraft.unresolved.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p>
          Luonnos ei julkaise hinnastoa, lähetä tarjouksia tai asiakasviestejä eikä aktivoi provisioita tai alennuksia.
        </p>
      </section>
      <p>
        Hallinta/tutkimus/myynti-vastuunjako on ehdotus. Käyttäjätunnisteet, aktiiviset jäsenyydet ja nykyiset oikeudet
        on varmennettava ennen vastuuttamista. Näyttönimi ei ole henkilön yksilöintiperuste.
      </p>
    </section>
  );
}
