"use client";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const maximum: Record<string, number> = { tax: 100, price: 10000000 };
const empty = (key: number) => ({ key, code: "", name: "", description: "", unit: "", price: "", tax: "" });
export function CatalogEditor() {
  const id = useId();
  const [rows, setRows] = useState([empty(0)]);
  const [nextKey, setNextKey] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const parse = (value: string) => Math.round(Number(value.replace(",", ".")) * 100);
  return (
    <form
      action="/workspace/commercial/save"
      method="post"
      aria-label="Tallenna uusi katalogiversio"
      className="ghds-panel flex flex-col gap-5"
      onSubmit={() => setSubmitted(true)}
    >
      <input type="hidden" name="action" value="catalog" />
      <input
        type="hidden"
        name="products"
        value={JSON.stringify(
          rows.map((r) => ({
            code: r.code,
            name: r.name,
            description: r.description,
            unit: r.unit,
            net_unit_cents: parse(r.price),
            tax_basis_points: parse(r.tax),
          })),
        )}
      />
      <h2 className="text-lg font-semibold">Uusi katalogi- ja hinnastoversio</h2>
      <FieldGroup className="md:grid md:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={`${id}-code`}>Katalogikoodi</FieldLabel>
          <Input id={`${id}-code`} name="code" required maxLength={80} />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-version`}>Versio</FieldLabel>
          <Input id={`${id}-version`} name="version" type="number" required min={1} max={1000000} />
        </Field>
      </FieldGroup>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={`${id}-terms`}>Versioon lukittavat ehdot</FieldLabel>
          <Textarea
            id={`${id}-terms`}
            name="terms"
            required
            maxLength={8000}
            placeholder="Palvelusisältö, sopimuskausi ja hyväksytyt maksuehdot"
          />
        </Field>
      </FieldGroup>
      {rows.map((row, index) => (
        <fieldset key={row.key} className="rounded-lg border p-4">
          <legend className="px-2 font-semibold">Tuote {index + 1}</legend>
          <FieldGroup className="md:grid md:grid-cols-2">
            {(
              [
                ["code", "Tuotekoodi", "text"],
                ["name", "Palvelun nimi", "text"],
                ["unit", "Laskutusyksikkö", "text"],
                ["price", "Veroton yksikköhinta (€)", "number"],
                ["tax", "ALV (%)", "number"],
                ["description", "Palvelun kuvaus", "text"],
              ] as const
            ).map(([key, label, type]) => (
              <Field key={key}>
                <FieldLabel htmlFor={`${id}-${index}-${key}`}>{label}</FieldLabel>
                <Input
                  id={`${id}-${index}-${key}`}
                  type={type}
                  min={type === "number" ? 0 : undefined}
                  max={maximum[key]}
                  step={type === "number" ? ".01" : undefined}
                  required={key !== "description"}
                  maxLength={key === "description" ? 2000 : 200}
                  value={row[key]}
                  onChange={(e) =>
                    setRows((old) => old.map((r, i) => (i === index ? { ...r, [key]: e.target.value } : r)))
                  }
                />
              </Field>
            ))}
          </FieldGroup>
          {rows.length > 1 && (
            <Button
              type="button"
              variant="outline"
              className="mt-3"
              onClick={() => {
                if (window.confirm("Poistetaanko tämä tallentamaton tuoterivi?"))
                  setRows((old) => old.filter((_, i) => i !== index));
              }}
            >
              Poista tuote {index + 1}
            </Button>
          )}
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={rows.length >= 50 || submitted}
          onClick={() => {
            setRows((old) => [...old, empty(nextKey)]);
            setNextKey((n) => n + 1);
          }}
        >
          Lisää tuote
        </Button>
        <Button type="submit" disabled={submitted}>
          {submitted ? "Tallennetaan…" : "Tallenna uusi katalogiversio"}
        </Button>
      </div>
      <p className="text-muted-foreground text-xs">
        Tallennus luo luonnoksen. Vasta erillinen hyväksyntä lukitsee hinnastoversion tarjouksille. Hintoja, veroja tai
        maksuehtoja ei oleteta.
      </p>
    </form>
  );
}
