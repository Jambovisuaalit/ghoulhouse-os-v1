// Non-authoritative browser preview of the published line_half_up_v1 policy.
// The mutation RPC always recalculates from released catalog prices.
export function previewLine(unitCents: number, quantity: number, taxBasisPoints: number) {
  if (
    !Number.isSafeInteger(unitCents) ||
    unitCents < 0 ||
    unitCents > 1000000000 ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > 9999 ||
    !Number.isSafeInteger(taxBasisPoints) ||
    taxBasisPoints < 0 ||
    taxBasisPoints > 10000
  )
    throw new RangeError("Virheellinen tarjousrivi");
  const netCents = unitCents * quantity;
  return { netCents, taxCents: Number((BigInt(netCents) * BigInt(taxBasisPoints) + BigInt(5000)) / BigInt(10000)) };
}
