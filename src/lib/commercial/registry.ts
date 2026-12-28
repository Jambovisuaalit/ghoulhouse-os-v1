export const commercialSections = [
  ["catalog", "Tuotekatalogi"],
  ["product", "Tuotekortti"],
  ["services", "Palvelusisällöt"],
  ["prices", "Hinnastot ja versiot"],
  ["offers", "Tarjousrekisteri"],
  ["generator", "Tarjousgeneraattori"],
  ["preview", "PDF-esikatselu"],
  ["compare", "Tarjousversioiden vertailu"],
  ["contracts", "Sopimusrekisteri"],
  ["contract", "Sopimuskortti"],
  ["approvals", "Hyväksyntäkeskus"],
  ["templates", "Dokumenttipohjat"],
] as const;
export const growthPilot = { monthlyCents: 75000, minimumMonths: 3, paymentDays: 7, billing: "Etukäteen" } as const;
export function illustrativeTotals(months: number) {
  if (!Number.isSafeInteger(months) || months < growthPilot.minimumMonths || months > 120)
    throw new RangeError("Virheellinen sopimuskausi");
  const net = growthPilot.monthlyCents * months;
  const vat = Math.round((net * 255) / 1000);
  return { net, vat, total: net + vat };
}

// Only working persisted workflows are linked from the operational workspace.
// Legacy/demo URLs remain separately permission-protected, not advertised as ready.
export const operationalCommercialSections = commercialSections.filter(([id]) =>
  ["catalog", "offers", "generator", "contracts", "approvals"].includes(id),
);
