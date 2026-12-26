"use client";

import { useState } from "react";

export function CsvImport() {
  const [csv, setCsv] = useState("");
  const [error, setError] = useState("");
  return (
    <form action="/workspace/crm/save" method="post" className="space-y-4 rounded-lg border p-4">
      <input type="hidden" name="action" value="import" />
      <p className="text-sm">
        CSV: business_id;name;municipality. Enintään 50 yritystä kerralla. Vain uudet yritykset lisätään.
      </p>
      <label className="block">
        CSV-tiedosto
        <input
          type="file"
          accept=".csv,text/csv"
          className="block w-full"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            if (file.size > 6000) {
              setError("Tiedosto on liian suuri. Jaa CSV pienempiin osiin.");
              return;
            }
            void file
              .text()
              .then((text) => {
                setCsv(text);
                setError("");
              })
              .catch(() => setError("Tiedostoa ei voitu lukea."));
          }}
        />
      </label>
      <label className="block">
        CSV-sisältö (voit myös liittää tekstin)
        <textarea
          name="csv"
          required
          maxLength={6000}
          rows={10}
          value={csv}
          onChange={(event) => {
            setCsv(event.target.value);
            setError("");
          }}
          className="bg-background block w-full rounded-md border p-3 font-mono text-sm"
          placeholder={"business_id;name;municipality\n"}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button
        type="submit"
        disabled={!csv.trim() || Boolean(error)}
        className="min-h-11 rounded-md border px-4 font-medium disabled:opacity-50"
      >
        Validoi ja tuo
      </button>
    </form>
  );
}
