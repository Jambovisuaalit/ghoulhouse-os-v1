"use client";
import { useState } from "react";

const modes = ["Päivä", "Viikko", "Kuukausi"] as const;
export function ContentCalendar() {
  const [mode, setMode] = useState<(typeof modes)[number]>("Viikko");
  const [offset, setOffset] = useState(0);
  const [base] = useState(() => new Date());
  const date = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  if (mode === "Kuukausi") {
    date.setDate(1);
    date.setMonth(date.getMonth() + offset);
  } else {
    date.setDate(date.getDate() + offset * (mode === "Viikko" ? 7 : 1));
    if (mode === "Viikko") date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  }
  const count =
    mode === "Kuukausi" ? new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate() : mode === "Viikko" ? 7 : 1;
  const format = new Intl.DateTimeFormat("fi-FI", { dateStyle: "medium" });
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {modes.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m);
              setOffset(0);
            }}
            className="min-h-11 rounded border px-3"
          >
            {m}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="min-h-11 rounded border px-3" onClick={() => setOffset((n) => n - 1)}>
          Edellinen
        </button>
        <span>{format.format(date)}</span>
        <button type="button" className="min-h-11 rounded border px-3" onClick={() => setOffset((n) => n + 1)}>
          Seuraava
        </button>
      </div>
      <p role="status">Julkaisutiedot eivät ole saatavilla.</p>
      <div className={mode === "Päivä" ? "grid gap-2" : "grid grid-cols-2 gap-2 sm:grid-cols-7"}>
        {Array.from({ length: count }, (_, i) => {
          const d = new Date(date);
          d.setDate(d.getDate() + i);
          return (
            <div key={i} className="min-h-24 rounded border p-2">
              <time>{format.format(d)}</time>
              <p className="text-sm">Ei saatavilla</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
