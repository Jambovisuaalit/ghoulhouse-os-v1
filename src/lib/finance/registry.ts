export const financeSections = [
  ["overview", "Talousdashboard"],
  ["invoices", "Laskurekisteri"],
  ["invoice", "Laskukortti"],
  ["payments", "Maksutapahtumat"],
  ["receivables", "Avoimet saatavat"],
  ["overdue", "Erääntyneet saatavat"],
  ["expenses", "Kulurekisteri"],
  ["commissions", "Provisioseuranta"],
  ["profitability", "Asiakas- ja projektikannattavuus"],
  ["budget", "Budjetointi"],
  ["netvisor", "Netvisor-integraatio"],
] as const;
export const financeMetrics = [
  "Liikevaihto",
  "Laskutus",
  "Saapuneet maksut",
  "Avoimet saatavat",
  "Erääntyneet saatavat",
  "Kulut",
  "Myyntikate",
  "Kassavirta",
] as const;
export const financePeriods = [
  ["month", "Tämä kuukausi"],
  ["previous", "Edellinen kuukausi"],
  ["quarter", "Tämä vuosineljännes"],
  ["year", "Tämä vuosi"],
] as const;
export const invoiceFields = [
  "Laskunumero",
  "Asiakas",
  "Laskupäivä",
  "Eräpäivä",
  "ALV 0 %",
  "ALV",
  "Kokonaissumma",
  "Maksettu",
  "Avoin summa",
  "Tila",
] as const;
