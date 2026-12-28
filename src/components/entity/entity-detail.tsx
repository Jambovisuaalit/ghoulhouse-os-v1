import type { ReactNode } from "react";

export type EntityField = { label: string; value: string | null };
export function EntityDetail({
  name,
  id,
  status,
  owner,
  fields,
  actions,
  children,
}: {
  name: string;
  id: string;
  status: string | null;
  owner: string | null;
  fields: readonly EntityField[];
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <article className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold break-words">{name}</h1>
          <p className="text-sm break-all">{id}</p>
          <p>Tila: {status ?? "Ei saatavilla"}</p>
          <p>Vastuuhenkilö: {owner ?? "Ei saatavilla"}</p>
        </div>
        {actions}
      </header>
      <dl className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
        {fields.map((f, i) => (
          <div key={i}>
            <dt className="text-sm font-medium">{f.label}</dt>
            <dd className="break-words">{f.value ?? "Ei saatavilla"}</dd>
          </div>
        ))}
      </dl>
      {children}
    </article>
  );
}
