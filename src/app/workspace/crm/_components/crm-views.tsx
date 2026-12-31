import type { ReactNode } from "react";

import Link from "next/link";

import { companyNextAction } from "@/lib/crm/next-action";
import { contactStateLabels } from "@/lib/crm/presentation";
import type { CompanyCardDetails, Contact } from "@/lib/crm/production";
import { statuses } from "@/lib/crm/production";

const fieldClass = "block min-h-11 w-full rounded-md border bg-background px-3";
const buttonClass = "min-h-11 rounded-md border px-4 font-medium";
const panelClass = "space-y-4 rounded-lg border p-4";

function Field({
  label,
  name,
  value = "",
  required = false,
  type = "text",
  maxLength = 200,
}: {
  label: string;
  name: string;
  value?: string | number;
  required?: boolean;
  type?: string;
  maxLength?: number;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        className={fieldClass}
        name={name}
        defaultValue={value}
        required={required}
        type={type}
        maxLength={maxLength}
      />
    </label>
  );
}

function ActionForm({
  action,
  company,
  children,
  label,
}: {
  action: string;
  company?: string;
  children?: ReactNode;
  label: string;
}) {
  return (
    <form action="/workspace/crm/save" method="post" className={panelClass}>
      <input type="hidden" name="action" value={action} />
      {company && <input type="hidden" name="company_id" value={company} />}
      {children}
      <button type="submit" className={buttonClass}>
        {label}
      </button>
    </form>
  );
}

export function CreateCompany() {
  return (
    <ActionForm action="company" label="Luo yritys">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Virallinen nimi" name="name" required />
        <Field label="Y-tunnus (1234567-8)" name="business_id" required maxLength={9} />
        <Field label="Kunta" name="municipality" maxLength={120} />
      </div>
      <p className="text-muted-foreground text-sm">
        Uusi yritys menee tutkimukseen. Kontaktointi ei aktivoidu automaattisesti.
      </p>
    </ActionForm>
  );
}

export { CompanyTable } from "./company-table";

export function ContactFields({ contact }: { contact?: Contact }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Nimi" name="name" value={contact?.name} required />
      <Field label="Tehtävänimike" name="title" value={contact?.title} maxLength={120} />
      <Field label="Sähköposti" name="email" type="email" value={contact?.email} maxLength={254} />
      <Field label="Puhelin" name="phone" type="tel" value={contact?.phone} maxLength={50} />
    </div>
  );
}

export function CompanyCard({
  company,
  contacts,
  contactCount,
  historyCount,
  ownerName,
  opportunityOptions,
  activeOpportunityId,
  prospectId,
  work,
  userId,
  create,
  update,
  history,
  contactReady,
  canReview,
}: {
  company: CompanyCardDetails;
  contacts: Contact[] | null;
  contactCount: number | null;
  historyCount: number | null;
  ownerName: string | null;
  opportunityOptions: { id: string; title: string }[];
  activeOpportunityId: string | null;
  prospectId: string | null;
  work: ReactNode;
  userId: string;
  create: boolean;
  update: boolean;
  contactReady: boolean | null;
  canReview: boolean;
  history: { id: string; kind: string; channel: string; note: string; occurred_at: string }[] | null;
}) {
  const mine = company.assigned_to === userId;
  const eligible = contactReady === true;
  const nextAction = companyNextAction({
    companyId: company.id,
    prospectId,
    activeOpportunityId,
    mine,
    eligible,
    create,
    update,
    hasContact: history === null ? null : history.some((event) => ["contact", "followup"].includes(event.kind)),
  });
  const checks = { unknown: "Vahvistamatta", clear: "Tarkistuksessa ei estettä", blocked: "Este havaittu" } as const;
  const industry = { remodeling: "Remontointi", other: "Muu", unknown: "Vahvistamatta" } as const;
  return (
    <div className="space-y-5">
      <div className={panelClass}>
        <h2 className="text-xl font-semibold">{company.name}</h2>
        <section aria-label="Seuraava toimenpide" className="flex flex-col gap-3">
          <p>Seuraavaksi: {company.next_action || "Valitse seuraava toimenpide yrityksen tilanteen mukaan."}</p>
          <div className="flex flex-wrap gap-3">
            <Link className="gh-primary-action" href={nextAction.href}>
              {nextAction.label}
            </Link>
            {nextAction.label !== "Tarkista yrityksen kelpoisuus" && (
              <Link className="gh-secondary-action" href={`/workspace/crm/revenue?company=${company.id}`}>
                Tutkimus ja hyväksynnät
              </Link>
            )}
          </div>
          <p className="text-muted-foreground text-sm">{nextAction.description}</p>
        </section>
        <dl className="grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground text-sm">Y-tunnus</dt>
            <dd>{company.business_id}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">ICP</dt>
            <dd>{company.icp_score === null ? "Ei laskettu" : `${company.icp_score}/100 (kirjattu arvio)`}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Kontaktointitila</dt>
            <dd className="font-semibold">{contactStateLabels[company.status]}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Vastuuhenkilö</dt>
            <dd>{company.assigned_to ? (ownerName ?? "Nimi ei saatavilla") : "Ei vastuuhenkilöä"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Paikkakunta (kirjattu)</dt>
            <dd>{company.municipality || "Ei tiedossa"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Verkkotunnus (kirjattu)</dt>
            <dd>{company.website_domain || "Ei tiedossa"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Toimiala (kirjattu)</dt>
            <dd>{industry[company.industry]}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Henkilöstö (kirjattu)</dt>
            <dd>{company.employees ?? "Ei tiedossa"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Viimeisin päivitys</dt>
            <dd>
              <time dateTime={company.updated_at}>
                {new Date(company.updated_at).toLocaleString("fi-FI", { timeZone: "Europe/Helsinki" })}
              </time>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Asiakkuushistoria</dt>
            <dd>{checks[company.customer_check]}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Kontaktointihistoria</dt>
            <dd>{checks[company.contact_check]}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Markkinointikiellot</dt>
            <dd>{checks[company.marketing_check]}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Päättäjä</dt>
            <dd>{company.decision_maker_verified ? "Vahvistettu CRM:ssä" : "Vahvistamatta"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Uusimaa</dt>
            <dd>{company.uusimaa ? "Vahvistettu CRM:ssä" : "Vahvistamatta"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Projektit yli 3 000 €</dt>
            <dd>{company.projects_over_3000 ? "Vahvistettu CRM:ssä" : "Vahvistamatta"}</dd>
          </div>
        </dl>
        <p>{company.status_evidence || "Kontaktointihistoria ja estolistat tarkistamatta."}</p>
        <p>
          {contactReady === null
            ? "Kontaktointikelpoisuutta ei voitu tarkistaa. Ei kontaktointia."
            : eligible
              ? "Ajantasainen kontaktointikelpoisuus varmennettu järjestelmästä. Tarkista toimivaltasi ennen yhteydenottoa."
              : "Ei kontaktointikelpoinen."}{" "}
          {mine ? "Omassa jonossasi." : ""} Kontaktointihyväksyntä ei tarkoita myyntikvalifiointia.
        </p>
        <p className="text-muted-foreground text-xs">
          Rekisteriin kirjattuja perustietoja ei esitetä viranomaisen vahvistamina. Tarkistusstatus ja lähdeperuste ovat
          erillisiä.
        </p>
        <nav aria-label="Yrityskortin osiot" className="flex flex-wrap gap-3">
          <a className="underline" href="#company-contacts">
            Yhteyshenkilöt
          </a>
          <a className="underline" href="#company-history">
            Kontaktointihistoria
          </a>
          <a className="underline" href="#company-work">
            Myynti, tehtävät, tarjoukset ja sopimukset
          </a>
          {update && (
            <a className="underline" href="#company-edit">
              Muokkaa tietoja
            </a>
          )}
        </nav>
      </div>
      <section id="company-contacts" className="space-y-3">
        <h3 className="font-semibold">Yhteyshenkilöt {contacts && contactCount !== null ? `(${contactCount})` : ""}</h3>
        <p className="text-muted-foreground text-sm">
          Tallennetut yhteystiedot; ajantasaisuus ei ole erikseen vahvistettu.
        </p>
        {contacts === null ? (
          <p role="status">Yhteystietoja ei voitu ladata.</p>
        ) : (
          contacts.length === 0 && <p>Ei tallennettuja yhteyshenkilöitä.</p>
        )}
        {contacts?.map((contact) =>
          update ? (
            <ActionForm key={contact.id} company={company.id} action="edit-contact" label="Tallenna yhteystieto">
              <input type="hidden" name="contact_id" value={contact.id} />
              <ContactFields contact={contact} />
            </ActionForm>
          ) : (
            <p key={contact.id}>
              {contact.name} – {contact.title} – {contact.email} – {contact.phone}
            </p>
          ),
        )}
        {contacts && contactCount !== null && contactCount > contacts.length && (
          <p>
            Näytetään {contacts.length} / {contactCount} yhteyshenkilöä.
          </p>
        )}
        {create && (
          <ActionForm company={company.id} action="contact" label="Lisää yhteyshenkilö">
            <ContactFields />
          </ActionForm>
        )}
      </section>
      <section id="company-history" className="space-y-3">
        <h3 className="font-semibold">
          Kontaktointihistoria {history && historyCount !== null ? `(${historyCount})` : ""}
        </h3>
        <p className="text-muted-foreground text-sm">
          CRM:ään kirjatut tapahtumat ja muistiinpanot. Kirjaus ei itsessään vahvista ulkopuolista viestintää.
        </p>
        {history === null ? (
          <p role="status">Kontaktointihistoriaa ei voitu ladata.</p>
        ) : (
          history.length === 0 && <p>Ei kirjattuja tapahtumia.</p>
        )}
        {history?.map((event) => (
          <article key={event.id} className="rounded-lg border p-3">
            <p className="font-medium">
              {new Date(event.occurred_at).toLocaleString("fi-FI", { timeZone: "Europe/Helsinki" })} · {event.kind} ·{" "}
              {event.channel}
            </p>
            <p className="whitespace-pre-wrap">{event.note}</p>
          </article>
        ))}
        {history && historyCount !== null && historyCount > history.length && (
          <p>
            Näytetään {history.length} / {historyCount} viimeisintä tapahtumaa.
          </p>
        )}
        {update && (
          <div id="company-contact-action" tabIndex={-1} className="scroll-mt-24">
            <ActionForm company={company.id} action="history" label="Kirjaa tapahtuma">
              <label className="block">
                Tapahtuma
                <select className={fieldClass} name="kind">
                  {mine && eligible && (
                    <>
                      <option value="contact">Yhteydenotto</option>
                      <option value="followup">Seurantayhteydenotto</option>
                    </>
                  )}
                  <option value="history">Aiempi historia / avoin keskustelu</option>
                  <option value="opt_out">Markkinointikielto (ESTO)</option>
                </select>
              </label>
              <label className="block">
                Kanava
                <select name="channel" className={fieldClass}>
                  <option value="phone">Puhelu</option>
                  <option value="email">Sähköposti</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="other">Muu</option>
                </select>
              </label>
              <label className="block">
                Myyntimahdollisuus (valinnainen)
                <select name="opportunity_id" className={fieldClass} defaultValue="">
                  <option value="">Yrityksen yleinen tapahtuma</option>
                  {opportunityOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                Muistiinpano
                <textarea
                  name="note"
                  required
                  maxLength={1000}
                  rows={3}
                  className="bg-background block w-full rounded-md border p-3"
                />
              </label>
              <p className="text-muted-foreground text-sm">
                Kirjaus siirtää yrityksen Seurannassa-tilaan (HOLD). Markkinointikielto estää kontaktoinnin (ESTO) ja
                poistaa yrityksen aktiivisesta jonosta.
              </p>
            </ActionForm>
          </div>
        )}
      </section>
      {work}
      {update && (
        <section id="company-edit">
          <h2 className="text-lg font-semibold">Muokkaa yritystietoja</h2>
        </section>
      )}
      {update && (
        <>
          {(!company.assigned_to || mine) && (
            <ActionForm
              company={company.id}
              action={mine ? "release" : "claim"}
              label={mine ? "Vapauta omasta jonosta" : "Varaa itselleni"}
            />
          )}
          <ActionForm company={company.id} action="details" label="Tallenna yritystiedot">
            <h3 className="font-semibold">Yritystiedot ja ICP</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Virallinen nimi" name="name" value={company.name} required />
              <Field label="Kunta" name="municipality" value={company.municipality} maxLength={120} />
              <Field
                label="Verkkotunnus (lähteestä, varmista)"
                name="website_domain"
                value={company.website_domain}
                maxLength={253}
              />
              <label className="block">
                Toimiala
                <select className={fieldClass} name="industry" defaultValue={company.industry}>
                  <option value="unknown">Vahvistamatta</option>
                  <option value="remodeling">Remontointi</option>
                  <option value="other">Muu (myös LVI/sähkö)</option>
                </select>
              </label>
              <Field label="Työntekijöitä" name="employees" value={company.employees ?? ""} type="number" />
            </div>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="uusimaa" defaultChecked={company.uusimaa} /> Uusimaa vahvistettu
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="projects_over_3000" defaultChecked={company.projects_over_3000} /> Projektit
              yli 3 000 € vahvistettu
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="decision_maker_verified" defaultChecked={company.decision_maker_verified} />{" "}
              Päättäjä vahvistettu
            </label>
            <Field label="Seuraava toimenpide" name="next_action" value={company.next_action} maxLength={500} />
          </ActionForm>
          {canReview && company.status !== "ESTO" && (
            <ActionForm company={company.id} action="review" label="Tallenna tarkistus">
              <h3 className="font-semibold">Kontaktointikelpoisuuden tarkistus</h3>
              <p className="text-muted-foreground text-sm">
                Tarkistettu-tila (OK) edellyttää aiemman asiakkuus-, kontaktointi- ja estohistorian varmistamista.
              </p>
              <label className="block">
                Tulos
                <select name="status" defaultValue={company.status} className={fieldClass}>
                  {statuses
                    .filter((status) => status !== "ESTO")
                    .map((status) => (
                      <option key={status} value={status}>
                        {contactStateLabels[status]}
                      </option>
                    ))}
                </select>
              </label>
              <label className="block">
                Lähde ja perustelut
                <textarea
                  name="status_evidence"
                  required
                  maxLength={1000}
                  rows={3}
                  defaultValue={company.status_evidence}
                  className="bg-background block w-full rounded-md border p-3"
                />
              </label>
            </ActionForm>
          )}
        </>
      )}
    </div>
  );
}
