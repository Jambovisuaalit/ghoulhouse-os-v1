import Link from "next/link";

import type { loadPersonalQueue } from "@/lib/crm/personal-queue";
import { dateTime } from "@/lib/workspace/sales-data";

const priorityLabels = { 1: "Korkea", 2: "Keskitaso", 3: "Matala" } as const;
const labels = ["Myöhässä", "Tänään", "Tuleva määräaika", "Seuraava toimi kirjattu", "Toimi täsmennettävä"];
export function PersonalQueue({ data }: { data: Awaited<ReturnType<typeof loadPersonalQueue>> }) {
  return (
    <div className="space-y-4">
      <p>
        Vain sinulle osoitetut, tietokannan ajantasaisen hyväksyntäportin läpäisseet yritykset. Tutkimus- ja estokohteet
        eivät kuulu jonoon.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <dl className="rounded-lg border p-4">
          <dt>Oma hyväksytty myyntijono</dt>
          <dd className="text-2xl font-semibold">
            {data.count}
            {data.queueTarget !== null ? ` / ${data.queueTarget}` : ""}
          </dd>
          <dd>
            {data.queueTarget === null
              ? "Jonotavoite ei saatavilla"
              : `Tavoitteesta puuttuu ${Math.max(0, data.queueTarget - data.count)} hyväksyttyä kohdetta`}
          </dd>
        </dl>
        <dl className="rounded-lg border p-4">
          <dt>Päivittäinen yhteydenottotavoite</dt>
          <dd className="text-2xl font-semibold">
            {data.todayContacts === null ? "Ei saatavilla" : data.todayContacts}
            {data.dailyTarget !== null ? ` / ${data.dailyTarget}` : ""}
          </dd>
          <dd>Tänään kirjatut yhteydenotot / tavoite. Tavoite ei ohita kontaktointilupaa.</dd>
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
                  <td className="px-3 py-3">{row.task_title ?? (row.next_action || "Ei kirjattu")}</td>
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
          Sivu {data.page + 1} / {data.pages}
        </span>
        {data.page + 1 < data.pages && (
          <Link className="underline" href={`/workspace/crm/queue?page=${data.page + 1}`}>
            Seuraava
          </Link>
        )}
      </nav>
    </div>
  );
}
