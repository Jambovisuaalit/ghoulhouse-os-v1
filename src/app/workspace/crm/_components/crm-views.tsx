import type { ReactNode } from "react";

import Link from "next/link";

import type { Company, Contact } from "@/lib/crm/production";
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

function assignmentLabel(assignedTo: string | null) {
  return assignedTo ? "Toinen myyjä" : "Vapaa";
}

export function CompanyTable({ companies, userId }: { companies: Company[]; userId: string }) {
  if (companies.length === 0) return <p className="rounded-lg border p-4">Ei yrityksiä tässä näkymässä.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b">
            {["Yritys", "Y-tunnus", "Kunta", "ICP", "Kontaktointi", "Vastuu", "Seuraava toimi"].map((label) => (
              <th key={label} scope="col" className="p-3 text-left">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {companies.map((company) => (
            <tr key={company.id} className="border-b">
              <td className="p-3 font-medium">
                <Link className="underline" href={`/workspace/crm/company?id=${company.id}`}>
                  {company.name}
                </Link>
              </td>
              <td className="p-3">{company.business_id}</td>
              <td className="p-3">{company.municipality || "—"}</td>
              <td className="p-3">{company.icp_score}/100</td>
              <td className="p-3">{company.status}</td>
              <td className="p-3">{company.assigned_to === userId ? "Minä" : assignmentLabel(company.assigned_to)}</td>
              <td className="p-3">{company.next_action || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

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
  userId,
  create,
  update,
  history,
  contactReady,
  canReview,
}: {
  company: Company;
  contacts: Contact[];
  userId: string;
  create: boolean;
  update: boolean;
  contactReady: boolean;
  canReview: boolean;
  history: { id: string; kind: string; channel: string; note: string; occurred_at: string }[];
}) {
  const mine = company.assigned_to === userId;
  const eligible = contactReady;
  return (
    <div className="space-y-5">
      <div className={panelClass}>
        <h2 className="text-xl font-semibold">{company.name}</h2>
        <Link className="underline" href={`/workspace/crm/revenue?company=${company.id}`}>
          Avaa tutkimus- ja hyväksyntätyötila
        </Link>
        <dl className="grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground text-sm">Y-tunnus</dt>
            <dd>{company.business_id}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">ICP</dt>
            <dd>{company.icp_score}/100</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Kontaktointitila</dt>
            <dd className="font-semibold">{company.status}</dd>
          </div>
        </dl>
        <p>{company.status_evidence || "Kontaktointihistoria ja estolistat tarkistamatta."}</p>
        <p>
          {eligible ? "Tarkista ajantasainen hyväksyntä tutkimustyötilasta." : "Ei kontaktointikelpoinen."}{" "}
          {mine ? "Omassa jonossasi." : ""}
        </p>
        <p>Seuraava toimenpide: {company.next_action || "Ei määritetty"}</p>
      </div>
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
                OK edellyttää aiemman asiakkuus-, kontaktointi- ja estohistorian varmistamista.
              </p>
              <label className="block">
                Tulos
                <select name="status" defaultValue={company.status} className={fieldClass}>
                  {statuses
                    .filter((status) => status !== "ESTO")
                    .map((status) => (
                      <option key={status}>{status}</option>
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
      <section className="space-y-3">
        <h3 className="font-semibold">Yhteyshenkilöt</h3>
        {contacts.length === 0 && <p>Ei yhteyshenkilöitä.</p>}
        {contacts.map((contact) =>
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
        {create && (
          <ActionForm company={company.id} action="contact" label="Lisää yhteyshenkilö">
            <ContactFields />
          </ActionForm>
        )}
      </section>
      <section className="space-y-3">
        <h3 className="font-semibold">Kontaktointihistoria</h3>
        {history.length === 0 && <p>Ei kirjattuja tapahtumia.</p>}
        {history.map((event) => (
          <article key={event.id} className="rounded-lg border p-3">
            <p className="font-medium">
              {new Date(event.occurred_at).toLocaleString("fi-FI", { timeZone: "Europe/Helsinki" })} · {event.kind} ·{" "}
              {event.channel}
            </p>
            <p className="whitespace-pre-wrap">{event.note}</p>
          </article>
        ))}
        {update && (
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
              Kirjaus asettaa HOLD-tilan. Markkinointikielto asettaa pysyvän ESTO-tilan ja poistaa yrityksen
              aktiivisesta jonosta.
            </p>
          </ActionForm>
        )}
      </section>
    </div>
  );
}
