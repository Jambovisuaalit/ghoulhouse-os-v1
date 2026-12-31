"use client";

import { useId } from "react";

import { signatureInstant } from "@/lib/commercial/signature-time";

export function SignatureTimeFields() {
  const id = useId();
  const input = "min-h-11 w-full rounded-md border bg-background px-3";
  return (
    <fieldset
      className="flex min-w-0 flex-col gap-3"
      aria-describedby={`${id}-help`}
      onChange={(event) => {
        const fields = event.currentTarget;
        const date = fields.querySelector<HTMLInputElement>('[name="signed_date"]');
        const time = fields.querySelector<HTMLInputElement>('[name="signed_time"]');
        const occurrence = fields.querySelector<HTMLSelectElement>('[name="signed_occurrence"]');
        if (!date || !time || !occurrence) return;
        time.setCustomValidity("");
        if (!date.value || !time.value) return;
        try {
          signatureInstant({ signed_date: date.value, signed_time: time.value, signed_occurrence: occurrence.value });
        } catch {
          time.setCustomValidity(
            "Tarkista Suomen aika. Kevään kellonsiirron puuttuvaa tuntia ei voi valita. Syksyn toistuvalle tunnille valitse kesä- tai talviaika.",
          );
        }
      }}
    >
      <legend className="font-medium">Todellinen allekirjoitusaika (Suomen aika)</legend>
      <label htmlFor={`${id}-date`}>Allekirjoituspäivä</label>
      <input id={`${id}-date`} className={input} type="date" name="signed_date" required />
      <label htmlFor={`${id}-time`}>Kellonaika Suomessa</label>
      <input id={`${id}-time`} className={input} type="time" name="signed_time" step={60} required />
      <p id={`${id}-help`} className="text-muted-foreground text-sm">
        Aika muunnetaan palvelimella UTC-ajaksi käyttäen Europe/Helsinki-aikavyöhykettä. Kesäaika huomioidaan
        automaattisesti.
      </p>
      <label htmlFor={`${id}-occurrence`}>Syksyn kellonsiirron toistuva tunti</label>
      <select id={`${id}-occurrence`} name="signed_occurrence" className={input} defaultValue="auto">
        <option value="auto">Automaattinen (tavallinen ajankohta)</option>
        <option value="earlier">Ensimmäinen kerta (kesäaika)</option>
        <option value="later">Toinen kerta (talviaika)</option>
      </select>
    </fieldset>
  );
}
