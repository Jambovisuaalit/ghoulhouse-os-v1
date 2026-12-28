import Link from "next/link";

import { ArrowUpRight, CalendarDays, CheckCircle2, CircleHelp, ClipboardList, CreditCard, Users } from "lucide-react";

import type { HomeTask, RoleHomeData } from "@/lib/dashboard/role-home.server";

import { randomUUID } from "node:crypto";

const guides = [
  {
    title: "Tehtävät ja työpäivä",
    icon: ClipboardList,
    text: "Aloita erääntyneistä tehtävistä. Lisää oma muistettava työ ja merkitse se valmiiksi vasta toteutuksen jälkeen.",
    href: "#omat-tyotehtavat",
    label: "Avaa omat tehtävät",
  },
  {
    title: "Asiakkuudet",
    icon: Users,
    text: "Tarkista aktiiviset asiakkuudet ja seuraava asiakastoimenpide. Puuttuva hyväksyntä ei tarkoita hyväksyttyä toimitusta.",
    href: "/workspace/accounts/customers",
    label: "Avaa asiakkaat",
  },
  {
    title: "Laskutus ja maksut",
    icon: CreditCard,
    text: "Tarkista laskutetut ja maksetut erikseen. Tarjous ei ole laskutusta eikä avoin lasku kassassa olevaa rahaa.",
    href: "/workspace/finance/overview",
    label: "Avaa talous",
  },
  {
    title: "Tiimin työ",
    icon: CalendarDays,
    text: "Tarkista työvuorot, tiimin avoimet tehtävät ja tavoitteet. Sopikaa puuttuvasta vastuusta ennen työn aloittamista.",
    href: "#tiimin-tilanne",
    label: "Avaa tiimin tilanne",
  },
] as const;

const focusedGuides = [
  {
    title: "Asiakaspalvelu",
    icon: Users,
    text: "Tarkista saapuneet asiakasviestit, kiireelliset kysymykset ja seuraava vastaus. Noudata sovittuja palveluehtoja; poikkeamat Jamille.",
    href: "/workspace/accounts/customers",
    label: "Avaa aktiiviset asiakkaat",
  },
  {
    title: "Sisältösuunnittelu",
    icon: CalendarDays,
    text: "Suunnittele julkaisut, ajankohdat ja materiaalit. Tarkista oikea asiakasbrändi, kuvaluvat ja palaute. Julkaise vasta hyväksynnän jälkeen.",
    href: "#omat-tyotehtavat",
    label: "Katso sisältötehtävät työlistalta",
  },
  {
    title: "Hallinto",
    icon: CreditCard,
    text: "Tarkista laskut, maksut ja avoimet saatavat tositteista. Kirjaa seuraava toimenpide ja puuttuvat tiedot; älä oleta maksua vahvistetuksi.",
    href: "/workspace/finance/overview",
    label: "Avaa talous",
  },
  {
    title: "Myynnin tuki",
    icon: ClipboardList,
    text: "Auta Villeä vastausten ja lähdeaineistojen tarkistuksessa. Kirjaa varmennetut ja epäselvät erikseen. Älä ohita kontaktointikieltoja.",
    href: "#omat-tyotehtavat",
    label: "Katso myynnin tukitehtävät työlistalta",
  },
] as const;

export function ManagementStart({ data, focused = false }: { data: RoleHomeData; focused?: boolean }) {
  const count = (period: "overdue" | "today") => data.work.find((x) => x.period === period)?.result?.count ?? null;
  const overdue = count("overdue"),
    today = count("today");
  const name = data.displayName?.split(/\s+/)[0];
  return (
    <section className="gh-crm-start" aria-label="Oma työpäivä">
      <div>
        <p className="gh-eyebrow">Oma työpöytä · {data.day.label}</p>
        <h2>{name ? `Hei, ${name}!` : "Hei!"}</h2>
        {focused && <p className="font-medium">Asiakaspalvelu · Sisältösuunnittelu · Hallinto · Myynnin tuki</p>}
        <p>
          {overdue === null || today === null
            ? "Tehtävien tilaa ei voitu varmentaa."
            : overdue > 0
              ? `Sinulla on ${overdue} erääntynyttä ja ${today} tänään erääntyvää omaa tehtävää.`
              : today > 0
                ? `Sinulla on ${today} tänään erääntyvää omaa tehtävää.`
                : "Sinulla ei ole tänään erääntyviä tai myöhästyneitä omia tehtäviä."}
        </p>
      </div>
      <div className="gh-crm-actions">
        <Link href="#omat-tyotehtavat" className="gh-primary-action">
          Omat tehtävät
        </Link>
        {focused && (
          <Link href="#tyoaikataulu" className="gh-secondary-action">
            Työaikataulu
          </Link>
        )}
        <Link href="#tyon-ohjeet" className="gh-secondary-action">
          Tarvitsen apua
        </Link>
      </div>
    </section>
  );
}

export function PersonalTaskActions({ task }: { task: HomeTask }) {
  if ("prospect_id" in task) return null;
  return (
    <div className="flex flex-wrap gap-2 pt-2">
      {(task.status === "open" ? ["in_progress", "done"] : ["done"]).map((next) => (
        <form key={next} action="/workspace/work-task/save" method="post">
          <input type="hidden" name="action" value="transition" />
          <input type="hidden" name="id" value={task.id} />
          <input type="hidden" name="status" value={task.status} />
          <input type="hidden" name="next" value={next} />
          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted"
          >
            {next === "done" ? <CheckCircle2 size={16} aria-hidden="true" /> : null}
            {next === "done" ? "Merkitse valmiiksi" : "Aloita"}
          </button>
        </form>
      ))}
    </div>
  );
}

export function PersonalTaskCreate() {
  const inputStyle = "bg-background min-h-11 w-full rounded-md border px-3 py-2";
  return (
    <details className="rounded-lg border p-3">
      <summary className="cursor-pointer min-h-11 flex items-center font-semibold">+ Lisää oma tehtävä</summary>
      <form className="space-y-3 pt-2" action="/workspace/work-task/save" method="post">
        <input type="hidden" name="action" value="create" />
        <input type="hidden" name="id" value={randomUUID()} />
        <label className="block text-sm font-medium">
          Tehtävä
          <input className={inputStyle} name="title" placeholder="Mitä pitää tehdä?" required maxLength={200} />
        </label>
        <label className="block text-sm font-medium">
          Lisätiedot
          <textarea className={inputStyle} name="description" rows={3} maxLength={2000} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Määräpäivä (valinnainen)
            <input className={inputStyle} type="date" name="due" />
          </label>
          <label className="block text-sm font-medium">
            Prioriteetti
            <select className={inputStyle} name="priority" defaultValue="3">
              {[1, 2, 3, 4, 5].map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button className="gh-primary-action" type="submit">
          Tallenna oma tehtävä
        </button>
      </form>
    </details>
  );
}

export function ManagementHelp({ teamAllowed, focused = false }: { teamAllowed: boolean; focused?: boolean }) {
  return (
    <section id="tyon-ohjeet" className="ghds-panel min-w-0 space-y-4 scroll-mt-24">
      <div className="flex items-center gap-2">
        <CircleHelp aria-hidden="true" size={22} />
        <h2 className="text-lg font-semibold">Apua päivittäiseen työhön</h2>
      </div>
      <p className="text-muted-foreground text-sm">
        Valitse työvaihe. Nämä ovat käytännön ohjeita, eivät automaattisesti luotuja tehtäviä tai hyväksyntöjä.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {(focused ? focusedGuides : guides)
          .filter((g) => teamAllowed || g.href !== "#tiimin-tilanne")
          .map(({ title, icon: Icon, text, href, label }) => (
            <div className="rounded-lg border p-4 min-w-0 space-y-2" key={title}>
              <Icon aria-hidden="true" size={20} />
              <h3 className="font-semibold">{title}</h3>
              <p className="text-sm">{text}</p>
              <Link href={href} className="inline-flex min-h-11 gap-2 items-center text-sm font-medium underline">
                {label}
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
          ))}
      </div>
      <div className="border-t pt-3">
        <h3 className="font-semibold">Etkö löydä tarvitsemaasi?</h3>
        <p className="text-sm">
          Ota yhteys GhoulHousen ylläpitoon{" "}
          <a className="underline" href="mailto:hello@ghoulhouse.fi">
            hello@ghoulhouse.fi
          </a>
          . Älä lähetä salasanoja tai asiakkaiden salaisia tietoja sähköpostitse.
        </p>
      </div>
    </section>
  );
}
