export const salesSections = [
  ["overview", "Oma työpöytä"],
  ["queue", "Priorisoitu myyntijono"],
  ["kanban", "Kanban-myyntiputki"],
  ["pipeline", "Myyntiputki"],
  ["contact", "Kontaktoinnin kirjaaminen"],
  ["discovery", "Tarvekartoitus"],
  ["calendar", "Tapaamiskalenteri"],
  ["followups", "Seurantatehtävät"],
  ["targets", "Myyntitavoitteet"],
  ["lost", "Hävityt kaupat"],
] as const;
export const proposedStages = [
  "Kontaktointivalmis",
  "Kontaktoitu",
  "Kartoitus sovittu",
  "Kartoitettu",
  "Tarjous lähetetty",
  "Neuvottelu",
  "Voitettu",
  "Hävitty",
] as const;
export const contactOutcomes = [
  "Ei tavoitettu",
  "Tavoitettu",
  "Seuranta sovittu",
  "Kartoitus sovittu",
  "Ei kiinnostusta",
  "Yhteydenottokielto",
] as const;
