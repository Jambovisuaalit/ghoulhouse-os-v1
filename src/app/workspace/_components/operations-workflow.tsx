import Link from "next/link";

import type { RoleHomeData } from "@/lib/dashboard/role-home.server";

const managementLanes = [
  {
    title: "Myynti",
    text: "Tarkista lähetettyjen viestien vastaukset, etene kartoituksiin ja tarjouksiin. Kontaktointi vain hyväksytyn jonon kautta.",
    href: "/workspace/sales/kanban",
    action: "Avaa myyntiputki",
  },
  {
    title: "Talous",
    text: "Tarkista kassavirta, erääntyvät yrityslaskut, saatavat ja palkanmaksun valmistelu. Varmenna maksut tositteista.",
    href: "/workspace/finance/overview",
    action: "Avaa talous",
  },
  {
    title: "Asiakastoimitukset",
    text: "Viimeistele asiakkaiden sovitut toimitukset ja tekniset työt. Ota seuraava työ omalta työlistalta.",
    href: "#omat-tyotehtavat",
    action: "Avaa omat työtehtävät",
  },
  {
    title: "Perehdytys",
    text: "Sovi vastuu, näytä työvaihe ja anna tilaa itsenäiselle tekemiselle. Kirjaa seuraava tehtävä OS:ään.",
    href: "#tyon-ohjeet",
    action: "Avaa työohjeet",
  },
] as const;

const operationsLanes = [
  {
    title: "Myynnin tuki",
    text: "Varmenna lähteitä ja seuraa sovittuja vastauksia. Tee ensin yhdessä, sitten sovitusti itse.",
    href: "/workspace/research",
    action: "Avaa tutkimusjono",
  },
  {
    title: "Hallinto",
    text: "Tarkista kassavirtaan liittyvät laskut, tositteet ja avoimet saatavat. Palkkavalmistelun tiedot käsitellään asianmukaisessa palkkahallinnossa.",
    href: "/workspace/finance/overview",
    action: "Avaa talous",
  },
  {
    title: "Asiakkuudet",
    text: "Tarkista asiakasviestit, projektin tila ja seuraava toimitus.",
    href: "/workspace/accounts/customers",
    action: "Avaa asiakkaat",
  },
  {
    title: "Sisältösuunnittelu",
    text: "Opettele sovitut työvaiheet, suunnittele ja vie luonnokset hyväksyntään. Pyydä palaute tarvittaessa.",
    href: "/workspace/content",
    action: "Avaa sisältötyökalu",
  },
] as const;

const number = new Intl.NumberFormat("fi-FI", { maximumFractionDigits: 2 });
const euros = new Intl.NumberFormat("fi-FI", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});
const date = new Intl.DateTimeFormat("fi-FI", { dateStyle: "short", timeZone: "UTC" });
const formatDate = (value: string) => date.format(new Date(`${value}T12:00:00Z`));

// Presentation only: callers choose the work mode from verified permissions.
// No personal-calendar data, user identifiers, new grants or inferred contact eligibility.
export function OperationsWorkflow({ data, mode }: { data: RoleHomeData; mode: "lead" | "operations" }) {
  const lanes = mode === "lead" ? managementLanes : operationsLanes;
  const goalRows = data.teamTargets?.rows
    .filter(
      (row) =>
        row.assigned_to === null &&
        (row.metric_code === "paid_new_customers" || row.metric_code === "new_monthly_billing_eur"),
    )
    .sort((a, b) => Number(b.metric_code === "paid_new_customers") - Number(a.metric_code === "paid_new_customers"));
  return (
    <section className="ghds-panel min-w-0 space-y-4" aria-label="Työnjako ja yhteinen tavoite">
      <div className="space-y-1">
        <p className="gh-eyebrow">Operatiiviset prioriteetit</p>
        <h2 className="text-xl font-semibold">
          {mode === "lead" ? "Rakenna, myy ja opasta" : "Hoida asiakkuudet ja kasvata itsenäistä vastuuta"}
        </h2>
        <p className="text-muted-foreground text-sm">
          Työtehtävät ja hyväksynnät GhoulHouse OS:ssa. Työajan suunnittelu Google-kalenterissa.
        </p>
      </div>
      {data.teamTargets === null ? (
        <p role="status" className="text-muted-foreground text-sm">
          Yhteistä liiketoimintatavoitetta ei voitu ladata.
        </p>
      ) : (
        <section className="min-w-0 space-y-2" aria-label="Yhteiset myyntitavoitteet">
          <h3 className="font-semibold">Yhteiset myyntitavoitteet</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {goalRows?.map((row) => (
              <div className="bg-muted/40 space-y-1 rounded-lg border p-3" key={row.id} data-goal={row.metric_code}>
                <p className="text-muted-foreground text-xs font-medium">
                  {row.metric_code === "paid_new_customers" ? "Maksavat asiakkaat" : "Uusi kuukausilaskutus (alv 0 %)"}
                </p>
                <p className="text-lg font-semibold">
                  {row.metric_code === "paid_new_customers"
                    ? `${number.format(row.target_value)} uutta maksavaa asiakasta`
                    : `${euros.format(row.target_value)} / kk`}
                </p>
                <p className="text-sm">
                  {formatDate(row.period_start)} – {formatDate(row.period_end)}
                </p>
              </div>
            ))}
          </div>
          {goalRows?.length ? (
            <p className="text-muted-foreground text-sm">
              Tavoite, ei toteuma. Maksut ja laskutus varmennetaan erikseen. Yhteisiä tavoitteita ei lasketa
              henkilökohtaisten päälle.
            </p>
          ) : (
            <p className="text-muted-foreground text-sm">Ei näkyvissä voimassa olevia yhteisiä myyntitavoitteita.</p>
          )}
        </section>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-2">
        {lanes.map((lane) => (
          <div className="min-w-0 space-y-2 rounded-lg border p-3" key={lane.title}>
            <h3 className="font-semibold">{lane.title}</h3>
            <p className="text-sm">{lane.text}</p>
            <Link href={lane.href} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium underline">
              {lane.action}
            </Link>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p className="text-muted-foreground text-sm">
          Arki, opiskelu ja vapaa-aika pidetään erillään työtehtävistä. Kalenteritietoja ei tuoda yrityksen CRM:ään.
        </p>
        <a
          href="https://calendar.google.com/calendar/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center text-sm font-medium underline"
        >
          Avaa Google-kalenteri
        </a>
      </div>
    </section>
  );
}
