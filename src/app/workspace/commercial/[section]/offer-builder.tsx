"use client";

import { useEffect, useRef, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { previewLine } from "@/lib/commercial/calculation";
import { money } from "@/lib/commercial/persistence";

type Catalog = { id: string; code: string; version: number; terms: string };
type Product = {
  id: string;
  catalog_id: string;
  name: string;
  description: string;
  unit: string;
  net_unit_cents: number;
  tax_basis_points: number;
};
const steps = [
  "Asiakas ja mahdollisuus",
  "Palvelut",
  "Sisältö ja sopimuskausi",
  "Hinnat ja ehdot",
  "Esikatselu",
  "Tallenna",
];

export function OfferBuilder({
  catalogs,
  products,
  opportunities,
  requestId,
  previousOffers,
  prefill = false,
}: {
  catalogs: Catalog[];
  products: Product[];
  opportunities: { id: string; title: string; company_id: string; companyName: string; businessId: string }[];
  prefill?: boolean;
  requestId: string;
  previousOffers: { id: string; opportunity_id: string; title: string; version: number }[];
}) {
  const initialOpportunity = prefill && opportunities.length === 1 ? opportunities[0] : null;
  const initialCatalog = prefill && catalogs.length === 1 ? catalogs[0] : null;
  const suggestedQuantities = (selectedCatalog: string) => {
    const catalog = catalogs.find((c) => c.id === selectedCatalog);
    const included = products.filter((p) => p.catalog_id === selectedCatalog);
    if (!prefill || included.length !== 1) return {};
    const product = included[0];
    return {
      [product.id]:
        catalog?.code === "GROWTH_PILOT" && ["kk", "month"].includes(product.unit.trim().toLowerCase()) ? 3 : 1,
    };
  };
  const [step, setStep] = useState(0);
  const [catalogId, setCatalogId] = useState(initialCatalog?.id ?? "");
  const [opportunityId, setOpportunityId] = useState(initialOpportunity?.id ?? "");
  const [title, setTitle] = useState(
    initialOpportunity
      ? `${initialOpportunity.companyName} – ${initialCatalog?.code === "GROWTH_PILOT" ? "Growth Pilot" : "tarjous"}`.slice(
          0,
          200,
        )
      : "",
  );
  const [previousId, setPreviousId] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>(() =>
    suggestedQuantities(initialCatalog?.id ?? ""),
  );
  const [submitted, setSubmitted] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (step > 0) heading.current?.focus();
  }, [step]);
  const selectedCompany = opportunities.find((o) => o.id === opportunityId);
  const catalog = catalogs.find((c) => c.id === catalogId);
  const available = products.filter((p) => p.catalog_id === catalogId);
  const selected = available.filter((p) => (quantities[p.id] ?? 0) > 0);
  const calculated = selected.map((p) => previewLine(p.net_unit_cents, quantities[p.id], p.tax_basis_points));
  const net = calculated.reduce((sum, line) => sum + line.netCents, 0);
  const tax = calculated.reduce((sum, line) => sum + line.taxCents, 0);
  const monthlyPilot =
    catalog?.code === "GROWTH_PILOT" && selected.some((p) => ["kk", "month"].includes(p.unit.trim().toLowerCase()));
  const minimumTermMet = !monthlyPilot || selected.every((p) => quantities[p.id] >= 3);
  const ready = Boolean(opportunityId && catalog && title.trim() && selected.length && minimumTermMet);
  const next = () => {
    if (form.current?.reportValidity()) setStep((s) => Math.min(s + 1, 5));
  };
  if (!catalogs.length || !opportunities.length)
    return (
      <Alert>
        <AlertTitle>Tarjouksen lähtötiedot puuttuvat</AlertTitle>
        <AlertDescription>
          Tarvitset oman hyväksytyn myyntimahdollisuuden ja julkaistun hinnaston. Hintoja tai hyväksyntää ei ohiteta
          tarjouslomakkeella.
        </AlertDescription>
      </Alert>
    );
  return (
    <form
      ref={form}
      action="/workspace/commercial/save"
      method="post"
      aria-label="Tallenna tarjousversio"
      className="ghds-panel flex flex-col gap-6"
      onSubmit={(event) => {
        if (step !== 5 || !ready || submitted) {
          event.preventDefault();
          if (step !== 5) next();
          return;
        }
        setSubmitted(true);
      }}
    >
      <input type="hidden" name="action" value="offer" />
      <input type="hidden" name="request_id" value={requestId} />
      <input type="hidden" name="catalog_id" value={catalogId} />
      <input type="hidden" name="opportunity_id" value={opportunityId} />
      <input type="hidden" name="title" value={title} />
      <input type="hidden" name="previous_id" value={previousId} />
      <input
        type="hidden"
        name="lines"
        value={JSON.stringify(selected.map((p) => ({ product_id: p.id, quantity: quantities[p.id] })))}
      />
      <ol aria-label="Tarjouksen vaiheet" className="flex flex-wrap gap-2 text-xs">
        {steps.map((name, index) => (
          <li
            key={name}
            aria-current={step === index ? "step" : undefined}
            className={step === index ? "font-bold" : "text-muted-foreground"}
          >
            {index + 1}. {name}
          </li>
        ))}
      </ol>
      <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">
        {steps[step]}
      </h2>
      {step === 0 && (
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="offer-opportunity">Oma hyväksytty myyntimahdollisuus</FieldLabel>
            <select
              id="offer-opportunity"
              value={opportunityId}
              onChange={(e) => {
                setOpportunityId(e.target.value);
                setPreviousId("");
              }}
              required
              className="min-h-11 rounded border p-2"
            >
              <option value="" disabled>
                Valitse asiakas ja myyntimahdollisuus
              </option>
              {opportunities.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </select>
          </Field>
          {selectedCompany && (
            <p className="text-sm">
              Asiakas: {selectedCompany.companyName} · Y-tunnus {selectedCompany.businessId}
            </p>
          )}
          <Field>
            <FieldLabel htmlFor="offer-previous">Edellinen tarjousversio (valinnainen)</FieldLabel>
            <select
              id="offer-previous"
              value={previousId}
              onChange={(e) => setPreviousId(e.target.value)}
              className="min-h-11 rounded border p-2"
            >
              <option value="">Ensimmäinen tarjousversio</option>
              {previousOffers
                .filter((o) => o.opportunity_id === opportunityId)
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title} / versio {o.version}
                  </option>
                ))}
            </select>
          </Field>
          <Field>
            <FieldLabel htmlFor="offer-title">Tarjouksen nimi</FieldLabel>
            <Input id="offer-title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />
          </Field>
        </FieldGroup>
      )}
      {step === 1 && (
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="offer-catalog">Julkaistu katalogi ja hinnasto</FieldLabel>
            <select
              id="offer-catalog"
              value={catalogId}
              onChange={(e) => {
                setCatalogId(e.target.value);
                setQuantities(suggestedQuantities(e.target.value));
              }}
              required
              className="min-h-11 rounded border p-2"
            >
              <option value="" disabled>
                Valitse hinnastoversio
              </option>
              {catalogs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} / {c.version}
                </option>
              ))}
            </select>
          </Field>
          {available.map((product) => (
            <Field key={product.id}>
              <FieldLabel htmlFor={`quantity-${product.id}`}>
                {product.name} – määrä ({product.unit})
              </FieldLabel>
              <Input
                id={`quantity-${product.id}`}
                type="number"
                min={0}
                max={9999}
                step={1}
                value={quantities[product.id] ?? 0}
                onChange={(e) =>
                  setQuantities((old) => ({
                    ...old,
                    [product.id]: Math.max(0, Math.min(9999, Math.floor(Number(e.target.value) || 0))),
                  }))
                }
              />
              <p className="text-muted-foreground text-xs">
                {money(product.net_unit_cents)} / {product.unit} ilman ALV · ALV {product.tax_basis_points / 100} %
              </p>
              {product.description && <p className="text-sm">{product.description}</p>}
            </Field>
          ))}
          {catalog && !selected.length && <p role="status">Valitse vähintään yksi palvelu antamalla määrä.</p>}
        </FieldGroup>
      )}
      {catalog?.code === "GROWTH_PILOT" && (
        <p className="text-sm">
          Growth Pilot: vähintään 3 kuukautta. Käytössä vain katalogiin hyväksytty palvelukuvaus ja hinta.
        </p>
      )}
      {!minimumTermMet && <p role="alert">Growth Pilotin kuukausituotteessa määrä on vähintään 3.</p>}
      {step === 2 && (
        <div className="flex flex-col gap-3">
          <p>
            Sisältö, laskutusyksikkö, sopimuskausi ja maksuehdot määräytyvät valitun hyväksytyn hinnastoversion
            ehdoista. Niitä ei muuteta vapaalla tekstillä hyväksynnän ohi.
          </p>
          <p className="rounded border p-4 whitespace-pre-wrap">{catalog?.terms}</p>
          <ul>
            {selected.map((p) => (
              <li key={p.id}>
                {p.name} · {quantities[p.id]} {p.unit}
              </li>
            ))}
          </ul>
        </div>
      )}
      {step === 3 && (
        <div className="flex flex-col gap-3">
          <p className="whitespace-pre-wrap">{catalog?.terms}</p>
          <dl className="grid grid-cols-2 gap-3">
            <dt>Veroton arvo</dt>
            <dd>{money(net)}</dd>
            <dt>Arvonlisävero</dt>
            <dd>{money(tax)}</dd>
            <dt>Yhteensä</dt>
            <dd>{money(net + tax)}</dd>
          </dl>
          <p className="text-muted-foreground text-sm">
            Palvelin laskee lopulliset hinnat julkaistusta hinnastosta. Selainarvoja ei hyväksytä hinnaksi.
          </p>
        </div>
      )}
      {step === 4 && (
        <article aria-label="Tarjouksen esikatselu" className="rounded-lg border p-5">
          <p className="text-xs font-semibold">GHOULHOUSE / TARJOUS</p>
          <h3 className="mt-4 text-lg font-semibold">{title}</h3>
          <p>{opportunities.find((o) => o.id === opportunityId)?.title}</p>
          <ul className="my-4 divide-y">
            {selected.map((p) => (
              <li key={p.id} className="py-2">
                {p.name} · {quantities[p.id]} {p.unit} · {money(p.net_unit_cents * quantities[p.id])} ilman ALV
              </li>
            ))}
          </ul>
          <p className="font-semibold">Yhteensä {money(net + tax)} sis. ALV</p>
          <p className="mt-4 text-sm whitespace-pre-wrap">{catalog?.terms}</p>
          <p className="mt-4 text-xs">PDF muodostetaan tallennetusta muuttumattomasta tarjousversiosta.</p>
        </article>
      )}
      {step === 5 && (
        <Alert>
          <AlertTitle>Valmis tallennettavaksi</AlertTitle>
          <AlertDescription>
            Tarjous tallennetaan muuttumattomana versiona sisäistä hyväksyntää varten. Asiakkaalle ei lähetetä viestiä
            automaattisesti. Tallennuksen jälkeen voit ladata PDF:n tarjousrekisteristä.
          </AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap gap-3">
        {step > 0 && (
          <Button type="button" variant="outline" onClick={() => setStep((s) => s - 1)} disabled={submitted}>
            Edellinen
          </Button>
        )}
        {step < 5 && (
          <Button type="button" onClick={next} disabled={step === 1 && (!selected.length || !minimumTermMet)}>
            Seuraava
          </Button>
        )}
        <Button type="submit" disabled={step !== 5 || !ready || submitted}>
          {submitted ? "Tallennetaan…" : "Tallenna tarjousversio"}
        </Button>
      </div>
    </form>
  );
}
