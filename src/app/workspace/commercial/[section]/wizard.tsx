"use client";
import { useState } from "react";

import { growthPilot, illustrativeTotals } from "@/lib/commercial/registry";

const steps = ["Asiakkaan valinta", "Palveluiden valinta", "Kaupalliset ehdot", "Tarjouksen esikatselu", "Hyväksyntä"];
const euro = (cents: number) =>
  new Intl.NumberFormat("fi-FI", { style: "currency", currency: "EUR" }).format(cents / 100);
export function CommercialWizard() {
  const [step, setStep] = useState(0);
  const totals = illustrativeTotals(3);
  return (
    <section className="space-y-4">
      <p role="status">Suunnitteluesikatselu. Asiakastietoja ei haeta eikä tarjouksia tallenneta.</p>
      <ol className="flex flex-wrap gap-2">
        {steps.map((label, i) => (
          <li key={label}>
            <button
              type="button"
              aria-current={step === i ? "step" : undefined}
              className="min-h-11 rounded border px-3"
              onClick={() => setStep(i)}
            >
              {i + 1}. {label}
            </button>
          </li>
        ))}
      </ol>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="space-y-4 rounded-lg border p-4">
          <h2 className="font-semibold">{steps[step]}</h2>
          {step === 0 ? (
            <p>Asiakas: Ei saatavilla. Keskitetty CRM-integraatio puuttuu.</p>
          ) : step === 1 ? (
            <p>Growth Pilot – {euro(growthPilot.monthlyCents)} / kk + ALV</p>
          ) : step === 2 ? (
            <p>Vähintään 3 kk · laskutus etukäteen · maksuehto 7 vrk.</p>
          ) : step === 3 ? (
            <p>PDF-esikatselu odottaa hyväksyttyä dokumenttipohjaa ja tietomallia.</p>
          ) : (
            <p>Hyväksyntä odottaa valtuutettua palvelinrajapintaa.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={step === 0}
              className="min-h-11 rounded border px-3"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              Edellinen
            </button>
            {step < 4 ? (
              <button
                type="button"
                className="min-h-11 rounded border px-3"
                onClick={() => setStep((s) => Math.min(4, s + 1))}
              >
                Seuraava esikatselu
              </button>
            ) : (
              <button type="button" disabled className="min-h-11 rounded border px-3">
                Lähetä hyväksyttäväksi
              </button>
            )}
          </div>
        </section>
        <aside className="rounded-lg border p-4">
          <h2 className="font-semibold">Laskentaesimerkki</h2>
          <dl className="mt-4 space-y-3">
            {[
              ["Kuukausihinta", euro(growthPilot.monthlyCents)],
              ["Sopimuskausi", "3 kk"],
              ["Sopimusarvo", euro(totals.net)],
              ["ALV (25,5 % oletus)", euro(totals.vat)],
              ["Kokonaissumma", euro(totals.total)],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm">{label}</dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </section>
  );
}
