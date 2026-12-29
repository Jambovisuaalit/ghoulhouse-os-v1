import Link from "next/link";

import type { loadPersonalQueue } from "@/lib/crm/personal-queue";
import { dateTime } from "@/lib/workspace/sales-data";

const priorityLabels = { 1: "Korkea", 2: "Keskitaso", 3: "Matala" } as const;
const labels = ["Myöhässä", "Tänään", "Tuleva määräaika", "Seuraava toimi kirjattu", "Toimi täsmennettävä"];
export function PersonalQueue({
  data,
  displayName,
}: {
  data: Awaited<ReturnType<typeof loadPersonalQueue>>;
  displayName: string | null;
}) {
  return (
    <section aria-label="Henkilökohtainen myyntityö" className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{displayName ? `${displayName} – oma myyntijono` : "Oma myyntijono"}</h2>
        <a href="/workspace/crm/queue" className="inline-flex min-h-11 items-center underline">
          Päivitä jono
        </a>
      </div>
      <p>
        Vain sinulle osoitetut, tietokannan ajantasaisen hyväksyntäportin läpäisseet yritykset. Tutkimus- ja estokohteet
        eivät kuulu jonoon. Kontaktointihyväksyntä ei tarkoita myyntikvalifiointia. Käyttäjää ei valita osoiterivin
        parametrilla.
      </p>
      <p className="text-muted-foreground text-sm">
        Järjestys: myöhässä olevat toimet, tämän päivän toimet, tulevat määräajat, kirjatut seuraavat toimet ja
        täsmennettävät toimet. Näiden sisällä korkea prioriteetti ensin, sitten määräaika, yritysnimi ja tunniste.
      </p>
      <p className="text-muted-foreground text-xs">
        Lähteet: crm_personal_sales_queue, sales_targets ja crm_contact_history. Päivitetty (luku):{" "}
        <time dateTime={data.readAt}>{dateTime(data.readAt)}</time>. Ei automaattista päivitystä.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <dl data-metric="queue-target" className="rounded-lg border p-4">
          <dt>Oma hyväksytty myyntijono</dt>
          <dd className="text-2xl font-semibold">
            {data.count}
            {data.queueTarget !== null ? ` / ${data.queueTarget}` : ""}
          </dd>
          <dd>
            {data.queueTarget === null
              ? "Henkilökohtaisesti vahvistettua jonotavoitetta ei ole saatavilla"
              : `Tavoitteesta puuttuu ${Math.max(0, data.queueTarget - data.count)} hyväksyttyä kohdetta`}
          </dd>
        </dl>
        <dl data-metric="daily-target" className="rounded-lg border p-4">
          <dt>Päivittäinen yhteydenottotavoite</dt>
          <dd className="text-2xl font-semibold">
            {data.todayContacts === null ? "Ei saatavilla" : data.todayContacts}
            {data.dailyTarget !== null ? ` / ${data.dailyTarget}` : ""}
          </dd>
          <dd>
            Tänään Suomen ajassa itse kirjatut yhteydenotto- ja seurantatapahtumat / tavoite. Ei yksilöllisten
            yritysten, tavoitettujen tai keskustelujen määrä. Tavoite ei ohita kontaktointilupaa.
          </dd>
          <dd>
            {data.dailyTarget === null
              ? "Henkilökohtaista päivätavoitetta ei voitu varmentaa."
              : data.todayContacts === null
                ? "Päivän toteumaa ei voitu varmentaa."
                : `Päivätavoitteesta jäljellä ${Math.max(0, data.dailyTarget - data.todayContacts)} yhteydenottoa`}
          </dd>
        </dl>
      </div>
      {data.rows.length === 0 ? (
        <p>Ei tällä hetkellä hyväksyttyjä, sinulle osoitettuja yrityksiä.</p>
      ) : (
        <div className="min-w-0 overflow-x-auto rounded-lg border">
          <table aria-label="Oma myyntijono" className="w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                {["Prioriteetti", "Yritys", "Y-tunnus", "Seuraava toimi", "Määräaika"].map((label) => (
                  <th key={label} scope="col" className="px-3 py-3">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="px-3 py-3">
                    {row.queue_priority === null ? "Ei määritetty" : priorityLabels[row.queue_priority as 1 | 2 | 3]}
                    <p className="text-muted-foreground text-xs">{labels[row.priority_rank]}</p>
                  </td>
                  <td className="px-3 py-3">
                    <Link className="font-medium underline" href={`/workspace/crm/company?id=${row.id}`}>
                      {row.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3">{row.business_id}</td>
                  <td className="min-w-40 px-3 py-3 break-words">
                    <p>{row.next_action || "Seuraava toimenpide täsmennettävä"}</p>
                    {row.task_title && <p className="text-muted-foreground text-xs">Avoin tehtävä: {row.task_title}</p>}
                  </td>
                  <td className="px-3 py-3">{row.next_due_at ? dateTime(row.next_due_at) : "Ei määritetty"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav aria-label="Myyntijonon sivutus" className="flex items-center gap-4">
        {data.page > 0 && (
          <Link className="underline" href={`/workspace/crm/queue?page=${data.page - 1}`}>
            Edellinen
          </Link>
        )}
        <span>
          {data.count} hyväksyttyä yritystä · Sivu {data.page + 1} / {data.pages}
        </span>
        {data.page + 1 < data.pages && (
          <Link className="underline" href={`/workspace/crm/queue?page=${data.page + 1}`}>
            Seuraava
          </Link>
        )}
      </nav>
    </section>
  );
}
