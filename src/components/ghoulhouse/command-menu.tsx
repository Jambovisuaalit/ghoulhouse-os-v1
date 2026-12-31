"use client";

import { useEffect, useRef, useState } from "react";

type Command = { id: string; label: string; href: string };

export function CommandMenu({ commands }: { commands: readonly Command[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState("");
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("fi")
      .trim();
  const matches = commands.filter((command) => normalize(command.label).includes(normalize(query)));

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!dialog.current?.open) dialog.current?.showModal();
      }
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, []);

  return (
    <>
      <button
        ref={trigger}
        className="gh-button gh-command-trigger"
        type="button"
        onClick={() => dialog.current?.showModal()}
      >
        Siirry näkymään <kbd>Ctrl/⌘ K</kbd>
      </button>
      <dialog
        ref={dialog}
        className="gh-command-dialog"
        aria-labelledby="gh-command-title"
        onClose={() => {
          setQuery("");
          trigger.current?.focus();
        }}
      >
        <h2 id="gh-command-title">Siirry näkymään</h2>
        <label htmlFor="gh-command-query">Hae näkymää</label>
        <input
          id="gh-command-query"
          className="gh-input"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              dialog.current?.close();
            }
          }}
        />
        <p role="status">{matches.length} hakutulosta</p>
        <ul>
          {matches.map((command) => (
            <li key={command.id}>
              <a
                className="gh-command-link"
                href={command.href}
                onClick={(event) => {
                  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
                  dialog.current?.close();
                  requestAnimationFrame(() => document.getElementById(command.id)?.focus());
                }}
              >
                {command.label}
              </a>
            </li>
          ))}
        </ul>
        <button className="gh-button" type="button" onClick={() => dialog.current?.close()}>
          Sulje
        </button>
      </dialog>
    </>
  );
}
