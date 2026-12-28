import Link from "next/link";

import type { OperationalAccounts as Data } from "@/lib/accounts/operational-accounts";
import { dateTime } from "@/lib/workspace/sales-data";

export function OperationalAccounts({ data, canOpenCrm }: { data: Data | null; canOpenCrm: boolean }) {
  return (
    <section className="space-y-3" aria-label="Palveluasiakkaat ilman vahvistettua aktiivista sopimusta">
      <div className="rounded-lg border p-4">
        <p className="text-muted-foreground text-sm">Palveluasiakkaat · sopimus vielä täsmäytettävä</p>
        <p className="text-3xl font-semibold tabular-nums">
          {data ? data.count.toLocaleString("fi-FI") : "Ei saatavilla"}
        </p>
        <p className="text-sm">
          Julkaistu projekti, voimassa oleva palveluoikeus ja aktiivinen asiakasportaalin käyttöoikeus. Ei näyttö
          allekirjoitetusta sopimuksesta tai maksusta.
        </p>
      </div>
      {data === null && (
        <p role="alert" className="rounded-lg border p-4">
          Palveluasiakkuuksia ei voitu varmentaa. Tämä ei tarkoita nollaa asiakasta.
        </p>
      )}
      {data?.rows.map((customer) => (
        <article className="rounded-lg border p-4 space-y-3" key={customer.id}>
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
          <p className="text-sm font-semibold">Palvelu käytössä · sopimustila täsmäytettävä</p>
          <p className="text-sm">CRM-vastuuhenkilö: {customer.owner ?? "Ei varmennettua vastuuhenkilöä"}</p>
          <ul className="divide-y">
            {customer.projects.map((project) => (
              <li key={project.id} className="py-2">
                <p className="font-medium">{project.title}</p>
                <p className="text-muted-foreground text-sm">Portaalissa julkaistu {dateTime(project.published_at)}</p>
              </li>
            ))}
          </ul>
          <p className="text-sm">Seuraava toimenpide: {customer.next_action ?? "Täsmäytä sopimus ja vastuuhenkilö."}</p>
        </article>
      ))}
      {data && data.pages > 1 && (
        <nav className="flex justify-between gap-2" aria-label="Palveluasiakkaiden sivutus">
          {data.page > 0 ? <Link href={`?operationalPage=${data.page - 1}`}>Edellinen</Link> : <span />}
          <span>
            Sivu {data.page + 1} / {data.pages}
          </span>
          {data.page + 1 < data.pages && <Link href={`?operationalPage=${data.page + 1}`}>Seuraava</Link>}
        </nav>
      )}
    </section>
  );
}
