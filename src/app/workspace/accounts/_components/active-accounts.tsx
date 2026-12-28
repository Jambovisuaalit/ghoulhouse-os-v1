import Link from "next/link";

import type { ActiveAccountPage } from "@/lib/accounts/active-accounts";
import { dateTime } from "@/lib/workspace/sales-data";

export function ActiveAccounts({ data, canOpenCrm }: { data: ActiveAccountPage | null; canOpenCrm: boolean }) {
  if (!data)
    return (
      <p role="alert" className="rounded-lg border p-4">
        Asiakkuustietoja ei voitu ladata. Yritä uudelleen.
      </p>
    );
  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-4">
        <p className="text-muted-foreground text-sm">Aktiivisen sopimuksen asiakkaat</p>
        <p className="text-3xl font-semibold tabular-nums">{data.count.toLocaleString("fi-FI")}</p>
        <p className="text-sm">Yritys lasketaan kerran, kun sillä on vähintään yksi todennetusti aktiivinen sopimus.</p>
      </div>
      {data.count === 0 && (
        <p role="status" className="rounded-lg border p-4">
          Ei vielä aktiivisiksi vahvistettuja sopimuksia. Aiempi asiakkuushistoria tai tarjous ei yksin vahvista
          aktiivista sopimusta.
        </p>
      )}
      {data.rows.map((customer) => (
        <article key={customer.id} className="space-y-4 rounded-lg border p-4">
          <header className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-xl font-semibold">
                {canOpenCrm ? (
                  <Link className="underline" href={`/workspace/crm/company?id=${customer.id}`}>
                    {customer.name}
                  </Link>
                ) : (
                  customer.name
                )}
              </h2>
              <p className="text-muted-foreground text-sm">Y-tunnus {customer.business_id || "Vahvistamatta"}</p>
            </div>
            <p className="rounded-md border px-3 py-1 text-sm font-medium">Aktiivinen</p>
          </header>
          <p>
            <strong>CRM-vastuuhenkilö:</strong>{" "}
            {customer.owner ?? (customer.owner_assigned ? "Nimeä ei voitu vahvistaa" : "Ei nimetty")}
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            <section aria-label="Palvelut ja sopimukset" className="space-y-3">
              <h3 className="font-semibold">Palvelusisältö ja sopimuskausi</h3>
              {customer.contracts.map((contract) => (
                <div key={contract.id} className="rounded-md border p-3 text-sm">
                  <p className="mb-2">Aktivointi kirjattu: {dateTime(contract.activated_recorded_at)}</p>
                  <ul className="space-y-3">
                    {contract.services.map((service, index) => (
                      <li key={`${contract.id}-${index}`}>
                        <p className="font-medium">
                          {service.name} · {service.quantity} × {service.unit}
                        </p>
                        <p className="whitespace-pre-wrap break-words">
                          {service.description || "Palvelukuvaus ei ole saatavilla."}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-muted-foreground">
                    Määrä ja yksikkö perustuvat lukittuun sopimusversioon. Sopimuskauden alku- ja loppupäivää ei ole
                    tallennettu erillisinä tietokenttinä.
                  </p>
                </div>
              ))}
            </section>
            <section aria-label="Asiakaskohtaiset tehtävät" className="space-y-3">
              <h3 className="font-semibold">Avoimet CRM-tehtävät ({customer.task_count})</h3>
              {customer.tasks.length ? (
                <ul className="space-y-2">
                  {customer.tasks.map((task) => (
                    <li key={task.id} className="rounded-md border p-3 text-sm">
                      <p className="font-medium">{task.title}</p>
                      <p>
                        {dateTime(task.due_at)} · {task.owner ?? "Vastuuhenkilön nimi vahvistamatta"}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm">Ei avoimia yritykseen linkitettyjä tehtäviä.</p>
              )}
              {customer.task_count > customer.tasks.length && (
                <p className="text-sm">
                  Näytetään {customer.tasks.length} ensimmäistä tehtävää.{" "}
                  {canOpenCrm && (
                    <Link className="underline" href={`/workspace/crm/company?id=${customer.id}`}>
                      Avaa yrityskortti
                    </Link>
                  )}
                </p>
              )}
              <div className="rounded-md border p-3">
                <h4 className="font-semibold">Seuraava toimenpide</h4>
                <p className="text-sm">
                  {customer.tasks[0]?.title ?? customer.crm_next_action ?? "Ei kirjattua toimenpidettä."}
                </p>
                <p className="text-muted-foreground text-xs">
                  {customer.tasks[0]
                    ? `Seuraava avoin CRM-tehtävä · ${dateTime(customer.tasks[0].due_at)}`
                    : "CRM:n kirjattu seuraava toimenpide"}
                  . Ei muuta kontaktointilupaa.
                </p>
              </div>
            </section>
          </div>
        </article>
      ))}
      {data.pages > 1 && (
        <nav aria-label="Asiakasnäkymän sivutus" className="flex items-center justify-between gap-2">
          {data.page > 0 ? (
            <Link className="rounded-md border p-3" href={`?page=${data.page - 1}`}>
              Edellinen
            </Link>
          ) : (
            <span />
          )}
          <span>
            Sivu {data.page + 1} / {data.pages}
          </span>
          {data.page + 1 < data.pages ? (
            <Link className="rounded-md border p-3" href={`?page=${data.page + 1}`}>
              Seuraava
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
