import Link from "next/link";
import { redirect } from "next/navigation";

import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import { importIssues } from "@/lib/crm/contact-import";
import { workspaceContext } from "@/lib/workspace/server";

import { ContactCsvInput } from "./csv-input";
import { randomUUID } from "node:crypto";

const batch = z.object({
  id: z.uuid(),
  source_name: z.string(),
  status: z.enum(["preview", "completed", "review"]),
  created_at: z.string(),
  report: z.array(
    z.object({
      row: z.number().int(),
      state: z.enum(["READY", "DUPLICATE", "INVALID_ID", "COMPANY_NOT_FOUND", "INVALID_CONTACT", "IDENTITY_CONFLICT"]),
      business_id: z.string(),
      name: z.string(),
    }),
  ),
});
export default async function ContactImportPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  for (const permission of ["sales.read", "sales.create"] as const)
    await requirePermission(context.client, context.active.id, permission).catch(() => redirect("/403"));
  const result = await context.client
    .from("crm_contact_imports")
    .select("id,source_name,status,created_at,report")
    .eq("organization_id", context.active.id)
    .eq("actor_id", context.userId)
    .order("created_at", { ascending: false })
    .limit(20);
  const parsed = z.array(batch).safeParse(result.data);
  if (result.error || !parsed.success)
    return (
      <section className="flex flex-col gap-3">
        <h1>Yhteyshenkilöiden tuonti</h1>
        <p role="alert">
          Kontaktituonnin tietokantavalmiutta ei voitu varmentaa. Olemassa oleva yritysrekisteri ei muutu. Uusi
          migraatio tarvitsee erillisen hyväksynnän.
        </p>
        <Link href="/workspace/crm/contacts">Yhteyshenkilörekisteriin</Link>
      </section>
    );
  const { id } = await searchParams;
  return (
    <section className="flex flex-col gap-5">
      <h1>Yhteyshenkilöiden tuonti</h1>
      <p>
        CSV: business_id;name;title;email;phone. Enintään 50 riviä / 10 000 tavua. Y-tunnus ratkaisee yrityksen vain
        nykyisessä organisaatiossa. Nimi tai verkkotunnus ei riitä yhdistämiseen.
      </p>
      <form action="/workspace/crm/contact-import/save" method="post" className="ghds-panel flex flex-col gap-4">
        <input type="hidden" name="action" value="preview" />
        <input type="hidden" name="request_id" value={randomUUID()} />
        <label htmlFor="source_name">Aineiston nimi (ei henkilötietoja)</label>
        <input id="source_name" name="source_name" required maxLength={120} className="min-h-11 rounded border p-2" />
        <ContactCsvInput />
        <p className="text-sm">
          Kuivaharjoittelu tallentaa aineiston omaan suojattuun tuontijonoon, ei vielä yhteyshenkilörekisteriin. Älä
          lisää asiattomia henkilötietoja tai salaisuuksia. Duplikaatti ei korvaa olemassa olevia tietoja.
        </p>
        <button className="min-h-11 rounded border px-4" type="submit">
          Tee kuivaharjoittelu
        </button>
      </form>
      <h2>Omat tuontierät ja tarkastusjono</h2>
      <p>
        Näytetään viimeiset 20 erää. Tarkastusjonon virheelliset rivit korjataan uuteen kuivaharjoitteluun;
        yritysliitosta ei voi ohittaa UUID:llä.
      </p>
      {parsed.data.length === 0 && <p>Ei tuontieriä.</p>}
      {parsed.data.map((b) => (
        <article key={b.id} id={b.id} className="ghds-panel flex flex-col gap-3">
          <h3>
            {b.source_name}
            {b.id === id ? " · valittu erä" : ""}
          </h3>
          <p role={b.id === id ? "status" : undefined}>
            {
              {
                preview: "Kuivaharjoittelu valmis — ei tuotu",
                completed: "Tuonti vahvistettu",
                review: "Vaatii manuaalisen tarkistuksen — mitään ei tuotu",
              }[b.status]
            }
          </p>
          <ul>
            {b.report.map((r) => (
              <li key={r.row}>
                Rivi {r.row}: {r.name} · {r.business_id || "Y-tunnus puuttuu"} · {importIssues[r.state]}
              </li>
            ))}
          </ul>
          {b.status !== "completed" && b.report.every((r) => r.state === "READY" || r.state === "DUPLICATE") && (
            <form action="/workspace/crm/contact-import/save" method="post">
              <input type="hidden" name="action" value="commit" />
              <input type="hidden" name="import_id" value={b.id} />
              <p>Vahvista vain tarkastettu erä. Kelpoisuus ja yritysliitokset tarkistetaan uudelleen palvelimella.</p>
              <button type="submit" className="min-h-11 rounded border px-4">
                Vahvista kontaktituonti
              </button>
            </form>
          )}
        </article>
      ))}
    </section>
  );
}
