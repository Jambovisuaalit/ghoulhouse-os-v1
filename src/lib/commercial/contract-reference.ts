import { z } from "zod";

// Lossless display reference for existing records, not a new legal document or
// running sequence. Retain all 128 bits so references cannot collide by truncation.
export function contractReference(id: string): string {
  const value = BigInt(`0x${z.uuid().parse(id).replaceAll("-", "")}`)
    .toString(36)
    .toUpperCase()
    .padStart(25, "0");
  return `SOP-${value.match(/.{5}/g)?.join("-")}`;
}
