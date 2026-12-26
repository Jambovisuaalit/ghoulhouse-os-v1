"use client";
import { useState } from "react";
export function ShiftCalendar() {
  const [month, setMonth] = useState(false);
  const [offset, setOffset] = useState(0);
  const [base] = useState(() => new Date());
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  if (month) {
    d.setDate(1);
    d.setMonth(d.getMonth() + offset);
  } else {
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
  }
  const count = month ? new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() : 7;
  const pad = (d.getDay() + 6) % 7;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {[false, true].map((m) => (
          <button
            key={String(m)}
            type="button"
            aria-pressed={month === m}
            className="min-h-11 rounded border px-3"
            onClick={() => {
              setMonth(m);
              setOffset(0);
            }}
          >
            {m ? "Kuukausi" : "Viikko"}
          </button>
        ))}
        <button type="button" className="min-h-11 border px-3" onClick={() => setOffset((n) => n - 1)}>
          Edellinen
        </button>
        <button type="button" className="min-h-11 border px-3" onClick={() => setOffset((n) => n + 1)}>
          Seuraava
        </button>
      </div>
      <h2>
        {d.toLocaleDateString("fi-FI", { month: "long", year: "numeric", ...(!month ? { day: "numeric" } : {}) })}
      </h2>
      <p role="status">Työvuorotiedot eivät ole saatavilla.</p>
      <div className="overflow-x-auto">
        <div className="grid min-w-[560px] grid-cols-7 gap-1">
          {["Ma", "Ti", "Ke", "To", "Pe", "La", "Su"].map((x) => (
            <div key={x}>{x}</div>
          ))}
          {Array.from({ length: pad }, (_, i) => (
            <div key={"pad" + i} />
          ))}
          {Array.from({ length: count }, (_, i) => {
            const day = new Date(d);
            day.setDate(d.getDate() + i);
            return (
              <div key={i} className="min-h-20 rounded border p-2">
                <time>{day.toLocaleDateString("fi-FI")}</time>
                <p className="text-xs">Ei saatavilla</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
