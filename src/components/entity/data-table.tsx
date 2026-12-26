"use client";
import type { ReactNode } from "react";
import { useState } from "react";

import { TableRegion } from "@/components/ghoulhouse/patterns";

export type Column<T> = {
  id: string;
  label: string;
  value: (row: T) => string | number;
  render?: (row: T) => ReactNode;
};
export function DataTable<T extends { id: string }>({
  rows,
  columns,
  pageSize = 25,
}: {
  rows: readonly T[] | null;
  columns: readonly Column<T>[];
  pageSize?: number;
}) {
  const [query, setQuery] = useState("");
  const [hidden, setHidden] = useState<string[]>([]);
  const [sort, setSort] = useState<{ id: string; desc: boolean } | null>(null);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const visible = columns.filter((c) => !hidden.includes(c.id));
  const size = Math.max(1, Math.floor(pageSize) || 25);
  const filtered = (rows ?? []).filter((row) =>
    visible.some((c) => String(c.value(row)).toLocaleLowerCase("fi").includes(query.toLocaleLowerCase("fi"))),
  );
  const column = columns.find((c) => c.id === sort?.id);
  if (column && sort)
    filtered.sort((a, b) => {
      const x = column.value(a),
        y = column.value(b);
      return (
        (typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), "fi", { numeric: true })) * (sort.desc ? -1 : 1)
      );
    });
  const last = Math.max(0, Math.ceil(filtered.length / size) - 1);
  const current = Math.min(page, last);
  return (
    <section className="space-y-4">
      <label className="block">
        Hae tietueita
        <input
          type="search"
          className="block min-h-11 w-full rounded-md border px-3"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
            setSelected([]);
          }}
        />
      </label>
      <details>
        <summary className="min-h-11 cursor-pointer">Sarakkeet</summary>
        {columns.map((c) => (
          <label key={c.id} className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={!hidden.includes(c.id)}
              disabled={visible.length === 1 && !hidden.includes(c.id)}
              onChange={() => {
                setHidden((old) => (old.includes(c.id) ? old.filter((x) => x !== c.id) : [...old, c.id]));
                setPage(0);
                setSelected([]);
              }}
            />
            {c.label}
          </label>
        ))}
      </details>
      {rows === null ? (
        <p role="status">Ei saatavilla</p>
      ) : (
        <>
          <TableRegion label="Tietuetaulukko">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th scope="col">Valinta</th>
                  {visible.map((c) => (
                    <th
                      key={c.id}
                      scope="col"
                      aria-sort={sort?.id === c.id ? (sort.desc ? "descending" : "ascending") : "none"}
                    >
                      <button
                        type="button"
                        className="min-h-11 px-2"
                        onClick={() => {
                          setSort({ id: c.id, desc: sort?.id === c.id ? !sort.desc : false });
                          setPage(0);
                        }}
                      >
                        {c.label}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.slice(current * size, (current + 1) * size).map((row) => (
                  <tr key={row.id} className="border-t">
                    <td>
                      <label className="flex min-h-11 items-center justify-center">
                        <input
                          type="checkbox"
                          aria-label={`Valitse tietue ${row.id}`}
                          checked={selected.includes(row.id)}
                          onChange={() =>
                            setSelected((old) =>
                              old.includes(row.id) ? old.filter((x) => x !== row.id) : [...old, row.id],
                            )
                          }
                        />
                      </label>
                    </td>
                    {visible.map((c) => (
                      <td key={c.id} className="px-2 py-3">
                        {c.render ? c.render(row) : c.value(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </TableRegion>
          {!filtered.length && <p role="status">Ei tietueita.</p>}
          <p role="status">
            {filtered.length} tietuetta · {filtered.filter((r) => selected.includes(r.id)).length} valittu
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
              className="min-h-11 rounded border px-3"
            >
              Edellinen
            </button>
            <span>
              {current + 1} / {last + 1}
            </span>
            <button
              type="button"
              disabled={current === last}
              onClick={() => setPage(current + 1)}
              className="min-h-11 rounded border px-3"
            >
              Seuraava
            </button>
          </div>
        </>
      )}
    </section>
  );
}
