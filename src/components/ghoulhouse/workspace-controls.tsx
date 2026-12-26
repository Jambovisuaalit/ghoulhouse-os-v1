"use client";
import { useEffect, useRef } from "react";

import type { WorkspaceOrganization } from "@/lib/workspace/context";
export function WorkspaceControls({
  organizations,
  activeId,
  displayName,
}: {
  organizations: WorkspaceOrganization[];
  activeId: string;
  displayName: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !element?.contains(event.target))
        element?.querySelectorAll<HTMLDetailsElement>("details[open]").forEach((item) => {
          item.open = false;
        });
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const opened = element?.querySelector<HTMLDetailsElement>("details[open]");
      if (opened) {
        event.stopPropagation();
        opened.open = false;
        opened.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    element?.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      element?.removeEventListener("keydown", onEscape);
    };
  }, []);
  return (
    <div ref={root} className="gh-workspace-controls">
      <details className="gh-workspace-menu" name="gh-workspace-menus">
        <summary className="gh-button">Organisaatio</summary>
        <div className="gh-workspace-popup">
          <p>Nykyinen: {organizations.find((org) => org.id === activeId)?.name}</p>
          <form action="/workspace/organization" method="post" className="flex flex-col gap-3">
            <label htmlFor="shell-organization">Organisaatio</label>
            <select
              className="gh-input"
              name="organization_id"
              id="shell-organization"
              defaultValue={activeId}
              required
            >
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
            <button className="gh-button" type="submit">
              Vaihda organisaatio
            </button>
          </form>
        </div>
      </details>
      <details className="gh-workspace-menu" name="gh-workspace-menus">
        <summary className="gh-button">Käyttäjä</summary>
        <div className="gh-workspace-popup">
          <p className="break-words">{displayName}</p>
          <nav aria-label="Käyttäjävalikko" className="flex flex-col gap-3">
            <a className="gh-command-link" href="/workspace/profile">
              Oma profiili
            </a>
            <a className="gh-command-link" href="/workspace/settings">
              Asetukset
            </a>
            <form action="/auth/logout" method="post">
              <button className="gh-button" type="submit">
                Kirjaudu ulos
              </button>
            </form>
          </nav>
        </div>
      </details>
    </div>
  );
}
