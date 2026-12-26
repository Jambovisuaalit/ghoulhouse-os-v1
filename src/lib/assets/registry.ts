export const assetSections = [
  ["grid", "Ruudukkonäkymä"],
  ["list", "Listanäkymä"],
  ["folders", "Asiakas- ja projektikansiot"],
  ["upload", "Lataa tiedostoja"],
  ["preview", "Materiaalin esikatselu"],
  ["versions", "Versiohistoria"],
  ["brand", "Brändimateriaalit"],
  ["permissions", "Käyttöoikeudet ja käyttöluvat"],
  ["archive", "Arkisto"],
] as const;
export const assetFields = [
  "Tiedostonimi",
  "Tiedostotyyppi",
  "Koko",
  "Asiakas",
  "Projekti",
  "Versio",
  "Käyttöoikeudet",
  "Käyttölupa",
] as const;
