"use client";
import { useState } from "react";

type Item = { id: number; name: string; size: number; error: string | null };
export function UploadStaging() {
  const [items, setItems] = useState<Item[]>([]);
  const [drag, setDrag] = useState(false);
  function add(files: FileList | null) {
    if (!files) return;
    const next = Array.from(files)
      .slice(0, 50)
      .map((file, i) => ({
        id: i,
        name: file.name,
        size: file.size,
        error: file.size === 0 ? "Tyhjä tiedosto" : null,
      }));
    setItems(next);
  }
  return (
    <section className="space-y-4">
      <p role="status">Paikallinen tiedostovalinta. Tiedostoja ei siirretä palvelimelle.</p>
      <section
        aria-label="Tiedostojen paikallinen valinta"
        className={`rounded-lg border-2 border-dashed p-6 ${drag ? "border-red-600" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          add(e.dataTransfer.files);
        }}
      >
        <label className="block">
          Vedä tiedostot tähän tai valitse tiedostot
          <input
            type="file"
            multiple
            className="mt-3 block max-w-full"
            onChange={(e) => {
              add(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        <p className="text-sm">Enintään 50 tiedostoa paikallisessa esikatselussa.</p>
      </section>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id} className="rounded border p-3">
            <p className="font-medium break-all">{item.name}</p>
            <p>{new Intl.NumberFormat("fi-FI").format(item.size)} tavua</p>
            <progress aria-label={`Siirto: ${item.name}`} value={0} max={100} className="w-full" />
            <p role={item.error ? "alert" : undefined}>{item.error ?? "Odottaa turvallista latausrajapintaa"}</p>
            <button
              type="button"
              className="min-h-11 underline"
              onClick={() => setItems((old) => old.filter((x) => x.id !== item.id))}
            >
              Poista valinnasta
            </button>
          </li>
        ))}
      </ul>
      <button type="button" disabled className="min-h-11 rounded border px-3">
        Lataa palvelimelle
      </button>
    </section>
  );
}
