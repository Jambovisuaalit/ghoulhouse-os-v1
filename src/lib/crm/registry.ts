export const crmSections = [
  ["overview", "CRM-dashboard"],
  ["queue", "Oma myyntijono"],
  ["companies", "Yritysrekisteri"],
  ["research", "Tutkimusjono"],
  ["suppression", "Estolistan tarkistus"],
  ["contacts", "Yhteyshenkilörekisteri"],
  ["create", "Luo yritys"],
  ["import", "CSV-tuonti"],
  ["duplicates", "Duplikaattien tarkastus"],
] as const;
export const companyTabs = [
  "Yleiskatsaus",
  "Yhteyshenkilöt",
  "Tutkimus",
  "Myynti",
  "Tarjoukset",
  "Sopimukset",
  "Projektit",
  "Talous",
  "Muistiinpanot",
  "Historia",
] as const;
export const companyColumns = [
  "Yritys",
  "Y-tunnus",
  "Sijainti",
  "Toimiala",
  "ICP",
  "Tila",
  "Vastuuhenkilö",
  "Seuraava toimenpide",
  "Viimeisin yhteydenotto",
  "Kontaktointikelpoisuus",
] as const;
export const contactColumns = [
  "Nimi",
  "Yritys",
  "Tehtävänimike",
  "Sähköposti",
  "Puhelin",
  "Kontaktointikelpoisuus",
] as const;
