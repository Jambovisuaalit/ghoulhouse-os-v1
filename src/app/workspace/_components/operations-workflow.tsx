import Link from "next/link";

import type { RoleHomeData } from "@/lib/dashboard/role-home.server";

const managementLanes = [
  {
    title: "Rakentaminen",
    text: "Viimeistele asiakkaiden toimitukset ja tekniset työt. Ota seuraava työ omalta työlistalta.",
    href: "#omat-tyotehtavat",
    action: "Avaa omat työtehtävät",
  },
  {
    title: "Myynti",
    text: "Tarkista vastaukset, etene tarvekartoituksiin ja tarjouksiin. Kontaktointi vain hyväksytyn jonon kautta.",
    href: "/workspace/sales/kanban",
    action: "Avaa myyntiputki",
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
    title: "Asiakkuudet",
    text: "Tarkista asiakasviestit, projektin tila ja seuraava toimitus.",
    href: "/workspace/accounts/customers",
    action: "Avaa asiakkaat",
  },
  {
    title: "Sisältösuunnittelu",
    text: "Suunnittele, luonnostele ja vie sisällöt hyväksyntään.",
    href: "/workspace/content",
    action: "Avaa sisältötyökalu",
  },
  {
    title: "Hallinto",
    text: "Tarkista laskut, tositteet ja avoimet saatavat. Kirjaa puuttuvat tiedot.",
    href: "/workspace/finance/overview",
    action: "Avaa talous",
  },
  {
    title: "Myynnin tuki",
    text: "Varmenna lähteitä ja seuraa sovittuja vastauksia. Tee ensin yhdessä, sitten sovitusti itse.",
    href: "#omat-tyotehtavat",
    action: "Avaa tukitehtävät",
  },
] as const;

const number = new Intl.NumberFormat("fi-FI", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("fi-FI", { dateStyle: "short", timeZone: "UTC" });
const formatDate = (value: string) => date.format(new Date(`${value}T12:00:00Z`));

// Presentation only: callers choose the work mode from verified permissions.
// No personal-calendar data, user identifiers, new grants or inferred contact eligibility.
export function OperationsWorkflow({ data, mode }: { data: RoleHomeData; mode: "lead" | "operations" }) {
  const lanes = mode === "lead" ? managementLanes : operationsLanes;
  const goalRows = data.teamTargets?.rows.filter(
    (row) => row.assigned_to === null && row.metric_code === "paid_new_customers",
  );
  return (
    <section className="ghds-panel min-w-0 space-y-4" aria-label="Työnjako ja yhteinen tavoite">
      <div className="space-y-1">
        <p className="gh-eyebrow">Työnjako</p>
        <h2 className="text-xl font-semibold">
          {mode === "lead" ? "Rakenna, myy ja opasta" : "Hoida asiakkuudet ja kasvata itsenäistä vastuuta"}
        </h2>
        <p className="text-muted-foreground text-sm">
          Työtehtävät ja hyväksynnät GhoulHouse OS:ssa. Työajan suunnittelu Google-kalenterissa.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
      {data.teamTargets === null ? (
        <p role="status" className="text-muted-foreground text-sm">
          Yhteistä liiketoimintatavoitetta ei voitu ladata.
        </p>
      ) : (
        goalRows?.map((row) => (
          <div className="bg-muted/40 space-y-1 rounded-lg border p-3" key={row.id}>
            <p className="text-muted-foreground text-xs font-medium">Yhteinen liiketoimintatavoite</p>
            <p className="text-lg font-semibold">{`${number.format(row.target_value)} uutta maksavaa asiakasta`}</p>
            <p className="text-sm">
              {formatDate(row.period_start)} – {formatDate(row.period_end)}. Tavoite, ei toteuma. Maksu varmennetaan
              erikseen.
            </p>
          </div>
        ))
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p className="text-muted-foreground text-sm">Kalenteritietoja ei tuoda yrityksen CRM:ään.</p>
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
