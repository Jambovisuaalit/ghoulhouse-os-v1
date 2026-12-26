import { z } from "zod";

export const prospectStage = z.enum(["PROSPECT", "RESEARCH", "QUALIFICATION", "APPROVED"]);
export const prospectTransitions = {
  PROSPECT: ["RESEARCH"],
  RESEARCH: ["QUALIFICATION"],
  QUALIFICATION: ["RESEARCH", "APPROVED"],
  APPROVED: ["RESEARCH"],
} as const;
// Proposal ONLY, no seed operation and no implicit treatment of HOLD/BLOCKED as stages.
export const proposedSalesProcess = [
  "PROSPECT",
  "RESEARCH",
  "QUALIFICATION",
  "APPROVED",
  "CONTACTED",
  "DISCOVERY",
  "PROPOSAL",
  "WON",
  "LOST",
] as const;
export const proposedSalesEdges = [
  ["APPROVED", "CONTACTED"],
  ["CONTACTED", "DISCOVERY"],
  ["DISCOVERY", "PROPOSAL"],
  ["PROPOSAL", "WON"],
  ["APPROVED", "LOST"],
  ["CONTACTED", "LOST"],
  ["DISCOVERY", "LOST"],
  ["PROPOSAL", "LOST"],
] as const;
export const growthPilotDraft = {
  code: "growth-pilot",
  version: 1,
  currency: "EUR",
  monthlyNetCents: 75000,
  minimumMonths: 3,
  minimumNetCents: 225000,
  taxBasisPointsProposed: 2550,
  taxVerified: false,
  releaseApproved: false,
  terms:
    "750 EUR/kk ilman ALV:tä. Vähintään 3 kuukautta, vähimmäisarvo 2 250 EUR ilman ALV:tä. Kuukausittain etukäteen, maksuehto 7 vuorokautta. 12 Instagram- ja Facebook-sisältöä 30 vuorokaudessa; kampanjasivu; ajastus ja julkaiseminen; yksi korjauskierros; kuukausiraportointi. Jatko toistaiseksi yhden kuukauden irtisanomisajalla, ellei muuta sovita.",
  unresolved: [
    "ALV 25,5 % vahvistamatta",
    "Hyväksyttyä ulkoista lähdedokumenttia ei ole luettu",
    "12 sisällön jako kanaviin sekä toimitus- ja hyväksymismenettely vahvistamatta",
  ],
} as const;
