"use client";
import { useId, useState } from "react";

import type { Contact } from "@/lib/crm/production";
import { type CallOutcome, callOutcomes, phoneHref } from "@/lib/crm/quick-call";
export function QuickCall({
  company,
  contacts,
  canCall,
  requestId,
}: {
  company: string;
  contacts: Contact[] | null;
  canCall: boolean;
  requestId: string;
}) {
  const id = useId();
  const [outcome, setOutcome] = useState<CallOutcome>("not_reached");
  const [next, setNext] = useState<string>(callOutcomes.not_reached.next);
  const [pending, setPending] = useState(false);
  return (
    <section className="rounded-lg border p-4" aria-labelledby="quick-call-heading">
      <h3 id="quick-call-heading" className="font-semibold">
        Soita ja kirjaa puhelutulos
      </h3>
      <p className="text-sm">
        Soittolinkki avaa laitteen puhelinsovelluksen. Se ei tallenna tai todista toteutunutta puhelua. Kirjaa tulos
        erikseen.
      </p>
      {canCall ? (
        <ul>
          {contacts?.map((contact) => {
            const href = phoneHref(contact.phone);
            return (
              <li key={contact.id} className="flex min-h-11 flex-wrap items-center gap-3">
                <span>{contact.name}</span>
                {href ? (
                  <a className="underline" href={href}>
                    Soita: {contact.phone}
                  </a>
                ) : (
                  <span>Kelvollinen puhelinnumero puuttuu</span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p>
          Soittaminen ja muut puhelutulokset edellyttävät omaa ajantasaisesti hyväksyttyä myyntijonoa. Kiellon voi silti
          kirjata.
        </p>
      )}
      {contacts === null && <p role="status">Yhteystietoja ei voitu ladata.</p>}
      {contacts?.length === 0 && <p>Lisää yhteyshenkilön numero yrityskortille soittolinkkiä varten.</p>}
      <form
        action="/workspace/crm/call/save"
        method="post"
        aria-label="Nopea puhelukirjaus"
        className="flex max-w-xl flex-col gap-3"
        onSubmit={() => setPending(true)}
      >
        <input type="hidden" name="company_id" value={company} />
        <input type="hidden" name="request_id" value={requestId} />
        <label htmlFor={`${id}-contact`}>
          Yhteyshenkilö
          <select
            id={`${id}-contact`}
            name="contact_id"
            className="bg-background block min-h-11 w-full rounded-md border px-3"
          >
            <option value="">Yrityksen yleinen puhelu</option>
            {contacts?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor={`${id}-outcome`}>
          Puhelun tulos
          <select
            id={`${id}-outcome`}
            name="outcome"
            value={canCall ? outcome : "do_not_contact"}
            className="bg-background block min-h-11 w-full rounded-md border px-3"
            onChange={(e) => {
              const key = e.target.value as CallOutcome;
              setOutcome(key);
              setNext(callOutcomes[key].next);
            }}
          >
            {Object.entries(callOutcomes).map(([key, value]) => (
              <option key={key} value={key} disabled={!canCall && key !== "do_not_contact"}>
                {value.label}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor={`${id}-next`}>
          Seuraava toimenpide
          <input
            id={`${id}-next`}
            name="next_action"
            value={!canCall || outcome === "do_not_contact" ? callOutcomes.do_not_contact.next : next}
            onChange={(e) => setNext(e.target.value)}
            readOnly={!canCall || outcome === "do_not_contact"}
            required
            maxLength={500}
            className="bg-background block min-h-11 w-full rounded-md border px-3"
          />
        </label>
        <label htmlFor={`${id}-note`}>
          Lisätieto (valinnainen)
          <input
            id={`${id}-note`}
            name="note"
            maxLength={500}
            className="bg-background block min-h-11 w-full rounded-md border px-3"
          />
        </label>
        <p className="text-sm">
          Tulos ja seuraava toimenpide tallentuvat yhdessä. Yhteydenotto siirtää yrityksen seurantaan; uusi kontaktointi
          vaatii normaalit tarkistukset. Kielto poistaa yrityksen aktiivisesta jonosta.
        </p>
        <button type="submit" disabled={pending} className="min-h-11 rounded-md border px-4">
          {pending ? "Tallennetaan…" : "Tallenna puhelutulos"}
        </button>
      </form>
    </section>
  );
}
