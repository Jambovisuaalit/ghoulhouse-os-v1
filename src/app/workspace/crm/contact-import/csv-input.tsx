"use client";
import { useState } from "react";

export function ContactCsvInput() {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  return (
    <div className="flex flex-col gap-3">
      <label htmlFor="contact-file">CSV-tiedosto</label>
      <input
        id="contact-file"
        type="file"
        accept=".csv,text/csv"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          if (file.size > 10000) {
            setError("Tiedosto ylittää 10 000 tavun rajan. Jaa aineisto pienempiin eriin.");
            setText("");
            return;
          }
          void file
            .text()
            .then((value) => {
              setText(value);
              setError("");
            })
            .catch(() => {
              setError("Tiedostoa ei voitu lukea.");
              setText("");
            });
        }}
      />
      <label htmlFor="contact_csv">CSV-sisältö</label>
      <textarea
        id="contact_csv"
        name="csv"
        required
        maxLength={10000}
        rows={8}
        className="rounded border p-2"
        placeholder="business_id;name;title;email;phone"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError("");
        }}
      />
      {error && <p role="alert">{error}</p>}
      <p className="text-sm">
        Tiedosto luetaan ensin vain selaimeen. Kuivaharjoittelupyyntö tarkistaa UTF-8-tavukoon, otsikot ja enintään 50
        riviä palvelimella.
      </p>
    </div>
  );
}
