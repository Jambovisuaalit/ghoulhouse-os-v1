// Display-only vocabulary. Never use labels as persisted status or approval values.
export const contactStatus = {
  OK: { label: "Tarkistettu", tone: "success" },
  HOLD: { label: "Seurannassa", tone: "warning" },
  ESTO: { label: "Yhteydenottokielto", tone: "danger" },
  EPÄSELVÄ: { label: "Tarkistettava", tone: "neutral" },
} as const;

export function contactStatusLabel(code: string) {
  switch (code) {
    case "OK":
      return contactStatus.OK.label;
    case "HOLD":
      return contactStatus.HOLD.label;
    case "ESTO":
      return contactStatus.ESTO.label;
    default:
      return contactStatus.EPÄSELVÄ.label;
  }
}
