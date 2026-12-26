"use client";

import type { ReactNode } from "react";
import { useState } from "react";

// Native form navigation remains functional without JavaScript.
export function AuthSubmit({ children, disabled = false }: { children: ReactNode; disabled?: boolean }) {
  const [pending, setPending] = useState(false);
  return (
    <button
      className="bg-primary text-primary-foreground min-h-11 w-full rounded-md px-4 py-2 font-medium focus-visible:outline-2 disabled:opacity-50"
      type="submit"
      disabled={disabled || pending}
      aria-disabled={disabled || pending}
      onClick={(event) => {
        if (event.currentTarget.form?.reportValidity()) {
          // Do not disable the submitter until native submission has been queued.
          setTimeout(() => setPending(true), 0);
        }
      }}
    >
      {pending ? "Odota…" : children}
    </button>
  );
}
