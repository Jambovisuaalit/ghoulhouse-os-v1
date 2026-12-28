import Link from "next/link";

import { Feedback, StatusBadge, ViewState } from "@/components/ghoulhouse/patterns";
import type { loadCompanyRegistry, RegistryFilter } from "@/lib/crm/company-registry";
import { contactStateLabels, contactStateTones } from "@/lib/crm/presentation";
import { statuses } from "@/lib/crm/production";

const dateFormat = new Intl.DateTimeFormat("fi-FI", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Helsinki",
});
const industryLabels = { remodeling: "Remontointi", other: "Muu", unknown: "Vahvistamatta" } as const;

const field = "bg-background block min-h-11 rounded-md border px-3";

export function CompanyRegistry({
  data,
  filter,
}: {
  data: Awaited<ReturnType<typeof loadCompanyRegistry>>;
  filter: RegistryFilter;
}) {
  const href = (page: number) =>
    `/workspace/crm/companies?${new URLSearchParams({ page: String(page), q: filter.term, state: filter.state ?? "" })}`;
  return (
    <div className="space-y-4">
      <div className="gh-registry-total">
        <p className="text-muted-foreground text-sm">Yrityksiä yhteensä</p>
        <p className="text-2xl font-semibold tabular-nums">{data.total.toLocaleString("fi-FI")}</p>
        <p className="text-sm">Yritystä. Tutkimusvarannon lähderivejä ei lasketa yrityksiksi.</p>
      </div>
      <form method="get" className="gh-registry-filter">
        <label className="block">
          Hae nimellä tai Y-tunnuksella
          <input name="q" type="search" defaultValue={filter.term} maxLength={100} className={field} />
        </label>
        <label className="block">
          Kontaktointitila
          <select name="state" className={field} defaultValue={filter.state ?? ""}>
            <option value="">Kaikki</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {contactStateLabels[status]}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="min-h-11 rounded-md border px-4">
          Hae
        </button>
        <Link href="/workspace/crm/companies" className="inline-flex min-h-11 items-center underline">
          Tyhjennä suodattimet
        </Link>
      </form>
      <p role="status">
        {data.count.toLocaleString("fi-FI")} hakutulosta · Näytetään {data.companies.length ? data.from + 1 : 0}–
        {data.from + data.companies.length} / {data.count.toLocaleString("fi-FI")}
      </p>
      {!data.ownersAvailable && (
        <Feedback kind="error">
          Kaikkien vastuuhenkilöiden nimiä ei voitu ladata. Yritysten muut tiedot ovat saatavilla.
        </Feedback>
      )}
      {data.companies.length === 0 ? (
        <ViewState
          kind="empty"
          title="Ei hakuehtoja vastaavia yrityksiä."
          description="Muuta hakusanaa tai tyhjennä suodattimet."
          action={
            <Link href="/workspace/crm/companies" className="inline-flex min-h-11 items-center underline">
              Näytä kaikki yritykset
            </Link>
          }
        />
      ) : (
        <>
          <div className="gh-registry-list min-w-0 overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-sm" aria-label="Yritysrekisterin taulukko">
              <thead className="bg-muted/50">
                <tr>
                  {[
                    "Yritys",
                    "Y-tunnus",
                    "Paikkakunta",
                    "Toimiala",
                    "Kontaktointitila",
                    "Vastuuhenkilö",
                    "Viimeisin päivitys",
                  ].map((label) => (
                    <th key={label} scope="col" className="px-3 py-3 font-medium whitespace-nowrap">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.companies.map((company) => (
                  <tr key={company.id} className="border-t">
                    <td className="min-w-44 px-3 py-3">
                      <Link className="font-medium underline" href={`/workspace/crm/company?id=${company.id}`}>
                        {company.name}
                      </Link>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">{company.business_id}</td>
                    <td className="px-3 py-3">{company.municipality || "Ei tiedossa"}</td>
                    <td className="px-3 py-3">{industryLabels[company.industry]}</td>
                    <td className="px-3 py-3">
                      <StatusBadge
                        tone={
                          company.contactReady === true
                            ? "success"
                            : company.status === "OK"
                              ? "warning"
                              : contactStateTones[company.status]
                        }
                      >
                        {contactStateLabels[company.status]}
                      </StatusBadge>
                      <p className="text-xs">
                        {company.contactReady === true
                          ? "Kontaktointikelpoinen"
                          : company.contactReady === null
                            ? "Lupaa ei voitu varmentaa"
                            : "Ei kontaktointilupaa"}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      {company.assigned_to ? company.ownerName || "Nimi ei saatavilla" : "Ei vastuuhenkilöä"}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <time dateTime={company.updated_at}>{dateFormat.format(new Date(company.updated_at))}</time>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="gh-registry-cards" aria-label="Yritysrekisterin yrityskortit">
            {data.companies.map((company) => (
              <li key={company.id} className="gh-registry-card">
                <Link className="gh-registry-card-title" href={`/workspace/crm/company?id=${company.id}`}>
                  {company.name}
                </Link>
                <div className="gh-registry-card-status">
                  <StatusBadge
                    tone={
                      company.contactReady === true
                        ? "success"
                        : company.status === "OK"
                          ? "warning"
                          : contactStateTones[company.status]
                    }
                  >
                    {contactStateLabels[company.status]}
                  </StatusBadge>
                  <span>
                    {company.contactReady === true
                      ? "Kontaktointikelpoinen"
                      : company.contactReady === null
                        ? "Lupaa ei voitu varmentaa"
                        : "Ei kontaktointilupaa"}
                  </span>
                </div>
                <dl>
                  <div>
                    <dt>Y-tunnus</dt>
                    <dd>{company.business_id}</dd>
                  </div>
                  <div>
                    <dt>Paikkakunta</dt>
                    <dd>{company.municipality || "Ei tiedossa"}</dd>
                  </div>
                  <div>
                    <dt>Toimiala</dt>
                    <dd>{industryLabels[company.industry]}</dd>
                  </div>
                  <div>
                    <dt>Vastuuhenkilö</dt>
                    <dd>{company.assigned_to ? company.ownerName || "Nimi ei saatavilla" : "Ei vastuuhenkilöä"}</dd>
                  </div>
                  <div>
                    <dt>Päivitetty</dt>
                    <dd>
                      <time dateTime={company.updated_at}>{dateFormat.format(new Date(company.updated_at))}</time>
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
      <nav aria-label="Yritysrekisterin sivutus" className="flex flex-wrap items-center gap-4">
        {data.page > 0 && (
          <Link className="inline-flex min-h-11 items-center rounded-md border px-3" href={href(data.page - 1)}>
            Edellinen
          </Link>
        )}
        <span aria-current="page">
          Sivu {data.page + 1} / {data.pages}
        </span>
        {data.page + 1 < data.pages && (
          <Link className="inline-flex min-h-11 items-center rounded-md border px-3" href={href(data.page + 1)}>
            Seuraava
          </Link>
        )}
      </nav>
    </div>
  );
}
