// Presentation only: stored values and business eligibility must never be inferred from these labels.
export const contactStateLabels = {
  EPÄSELVÄ: "Tarkistettava",
  OK: "Tarkistettu",
  HOLD: "Seurannassa",
  ESTO: "Kontaktointi estetty",
} as const;
export const contactStateTones = {
  EPÄSELVÄ: "neutral",
  OK: "success",
  HOLD: "warning",
  ESTO: "danger",
} as const;
