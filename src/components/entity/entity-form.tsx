"use client";
import type { FormEvent, ReactNode } from "react";
import { useEffect, useState } from "react";

export function EntityForm({
  children,
  onSave,
  onCancel,
}: {
  children: ReactNode;
  onSave: (data: FormData) => Promise<{ ok: boolean }>;
  onCancel: () => void;
}) {
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const data = new FormData(e.currentTarget);
    setPending(true);
    setError(false);
    try {
      const result = await onSave(data);
      if (result.ok) setDirty(false);
      else setError(true);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <form className="space-y-5" onChange={() => setDirty(true)} onSubmit={submit} aria-busy={pending}>
      <fieldset disabled={pending} className="space-y-4">
        {children}
      </fieldset>
      {error && <p role="alert">Tallennus ei onnistunut. Tarkista tiedot ja yritä uudelleen.</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className="bg-primary text-primary-foreground min-h-11 rounded px-4">
          {pending ? "Tallennetaan…" : "Tallenna"}
        </button>
        <button
          type="button"
          disabled={pending}
          className="min-h-11 rounded border px-4"
          onClick={() => {
            if (!dirty || window.confirm("Hylätäänkö tallentamattomat muutokset?")) onCancel();
          }}
        >
          Peruuta
        </button>
      </div>
    </form>
  );
}
