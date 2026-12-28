export const projectSections = [
  ["overview", "Projektiportfolio"],
  ["list", "Projektilista"],
  ["create", "Luo projekti"],
  ["kanban", "Kanban-tehtävätaulu"],
  ["tasks", "Tehtäväluettelo"],
  ["timeline", "Aikajana"],
  ["milestones", "Välitavoitteet"],
  ["deliveries", "Toimitukset"],
  ["materials", "Projektimateriaalit"],
  ["history", "Tapahtumahistoria"],
] as const;
export const proposedTaskStages = [
  "Suunnitteilla",
  "Valmis aloitettavaksi",
  "Työn alla",
  "Katselmoinnissa",
  "Valmis",
] as const;
export const projectFields = [
  "Projekti",
  "Asiakas",
  "Laajuus",
  "Vastuuhenkilö",
  "Aloitus",
  "Määräaika",
  "Tila",
  "Valmistumisaste",
] as const;
export const taskFields = ["Tehtävä", "Vastuuhenkilö", "Prioriteetti", "Määräaika", "Tila", "Riippuvuudet"] as const;
