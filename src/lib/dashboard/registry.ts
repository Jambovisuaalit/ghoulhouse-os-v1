import type { Permission } from "@/lib/auth/authorization";

export type DashboardDefinition = { id: string; title: string; permission: Permission; metrics: readonly string[]; panels: readonly string[] };
export const dashboards: readonly DashboardDefinition[] = [
  {
    "id": "management",
    "title": "Johto",
    "permission": "management.read",
    "metrics": [
      "Liikevaihto",
      "MRR",
      "Myyntitavoitteet",
      "Myyntiputken arvo",
      "Aktiiviset asiakkaat",
      "Avoimet saatavat"
    ],
    "panels": [
      "Liikevaihdon kehitys",
      "Projektien toimitustilanne",
      "Hyväksyntää odottavat asiat",
      "Liiketoimintariskit"
    ]
  },
  {
    "id": "sales",
    "title": "Myynti",
    "permission": "sales.read",
    "metrics": [
      "Avoimet tarjoukset",
      "Henkilökohtaiset tavoitteet",
      "Myynnin konversiot"
    ],
    "panels": [
      "Päivän myyntijono",
      "Seuraavat yhteydenotot",
      "Tapaamiset"
    ]
  },
  {
    "id": "accounts",
    "title": "Asiakkuudet",
    "permission": "accounts.read",
    "metrics": [
      "Asiakkaiden tilanne",
      "Päättyvät sopimukset"
    ],
    "panels": [
      "Tulevat toimitukset",
      "Asiakaspalautteet"
    ]
  },
  {
    "id": "production",
    "title": "Tuotanto",
    "permission": "production.read",
    "metrics": [
      "Kapasiteetti",
      "Myöhässä olevat tehtävät"
    ],
    "panels": [
      "Päivän työjono",
      "Hyväksyntää odottavat sisällöt"
    ]
  },
  {
    "id": "finance",
    "title": "Talous",
    "permission": "finance.read",
    "metrics": [
      "Liikevaihto",
      "Avoimet saatavat",
      "Erääntyneet saatavat",
      "Kassatilanne"
    ],
    "panels": [
      "Maksutapahtumat",
      "Laskutuksen kehitys"
    ]
  },
  {
    "id": "hr",
    "title": "Henkilöstö",
    "permission": "hr.read",
    "metrics": [
      "Aktiiviset työntekijät",
      "Työtunnit",
      "Päättyvät työsopimukset"
    ],
    "panels": [
      "Hyväksyttävät työtunnit",
      "Henkilöstötapahtumat"
    ]
  },
  {
    "id": "technical",
    "title": "Tekninen ylläpito",
    "permission": "technical.read",
    "metrics": [
      "Palveluiden tila",
      "Avoimet häiriöt",
      "Epäonnistuneet integraatiot"
    ],
    "panels": [
      "Järjestelmätapahtumat",
      "Tekniset tehtävät"
    ]
  }
];
