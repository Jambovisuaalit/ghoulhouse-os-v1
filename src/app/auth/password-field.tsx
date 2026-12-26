"use client";

import { useState } from "react";

export function PasswordField({
  id,
  autoComplete,
  minLength = 1,
  disabled = false,
}: {
  id: string;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
  disabled?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex min-w-0 items-center gap-2">
      <input
        id={id}
        name={id}
        autoComplete={autoComplete}
        type={visible ? "text" : "password"}
        minLength={minLength}
        maxLength={128}
        required
        disabled={disabled}
        className="min-h-12 min-w-0 flex-1 rounded-md border border-[#817a72] bg-background px-3 text-foreground focus-visible:outline-2"
        onInvalid={(event) => {
          const field = event.currentTarget;
          let message = "Tarkista salasana.";
          if (field.validity.valueMissing) message = "Anna salasana.";
          else if (field.validity.tooShort) message = `Salasanassa on oltava vähintään ${minLength} merkkiä.`;
          field.setCustomValidity(message);
        }}
        onInput={(event) => event.currentTarget.setCustomValidity("")}
      />
      <button
        type="button"
        disabled={disabled}
        aria-controls={id}
        aria-pressed={visible}
        aria-label={`Näytä salasana: ${id === "confirm" ? "vahvistus" : "salasana"}`}
        className="min-h-12 shrink-0 rounded-md border border-[#817a72] px-3 text-sm"
        onClick={() => setVisible((value) => !value)}
      >
        {visible ? "Piilota" : "Näytä"}
      </button>
    </div>
  );
}
