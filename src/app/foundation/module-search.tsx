"use client";

import { useState } from "react";

import { ModuleIcon } from "./module-icon";
import { sections } from "./sections";

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fi")
    .trim();
}

export function ModuleSearch() {
  const [query, setQuery] = useState("");
  const normalized = normalize(query);
  const matches = sections
    .map((name, index) => ({ name, index }))
    .filter(({ name }) => normalize(name).includes(normalized));
  return (
    <section aria-labelledby="module-search-title" className="gh-panel mt-6">
      <h2 className="text-lg font-semibold" id="module-search-title">
        Etsi moduuli
      </h2>
      <p className="mt-2 text-sm" id="gh-search-help">
        Haku etsii moduulien nimistä. Se ei hae asiakas- tai liiketoimintatietoja.
      </p>
      <label className="mt-4 block text-sm font-medium" htmlFor="gh-search">
        Hae moduulia
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          aria-describedby="gh-search-help"
          aria-controls="gh-search-results"
          className="gh-input min-w-0 flex-1"
          id="gh-search"
          type="search"
          value={query}
          maxLength={100}
          placeholder="Esimerkiksi tuotanto"
          onChange={(event) => setQuery(event.target.value)}
        />
        {query && (
          <button
            className="gh-button"
            type="button"
            onClick={() => {
              setQuery("");
              document.getElementById("gh-search")?.focus();
            }}
          >
            Tyhjennä haku
          </button>
        )}
      </div>
      <p role="status" className="mt-2 text-sm">
        {normalized
          ? `${matches.length} ${matches.length === 1 ? "hakutulos" : "hakutulosta"}`
          : `${sections.length} moduulia suunnitteilla`}
      </p>
      <div id="gh-search-results">
        {normalized &&
          (matches.length ? (
            <ul aria-label="Moduulihaun tulokset" className="mt-3 grid gap-2 sm:grid-cols-2">
              {matches.map(({ name, index }) => (
                <li key={name}>
                  <a
                    className="gh-search-result"
                    href={`#module-${index}`}
                    onClick={(event) => {
                      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0)
                        return;
                      requestAnimationFrame(() => document.getElementById(`module-${index}`)?.focus());
                    }}
                  >
                    <ModuleIcon index={index} />
                    <span className="gh-module-title">{name}</span>
                    <span className="gh-result-status text-xs">Suunnitteilla</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm">Moduuleja ei löytynyt. Kokeile toista hakusanaa tai tyhjennä haku.</p>
          ))}
      </div>
    </section>
  );
}
