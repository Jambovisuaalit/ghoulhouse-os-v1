import { Temporal } from "temporal-polyfill";
import { z } from "zod";

const signatureTime = z.object({
  signed_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  signed_time: z.string().regex(/^\d{2}:\d{2}$/),
  signed_occurrence: z.enum(["auto", "earlier", "later"]).default("auto"),
});

// Never interpret the input in the browser/server's own time zone. Reject gaps
// and require an explicit choice for the repeated autumn hour.
export function signatureInstant(input: unknown): string {
  const { signed_date, signed_time, signed_occurrence } = signatureTime.parse(input);
  const local = Temporal.PlainDateTime.from(`${signed_date}T${signed_time}`, { overflow: "reject" });
  const zoned = local.toZonedDateTime("Europe/Helsinki", {
    disambiguation: signed_occurrence === "auto" ? "reject" : signed_occurrence,
  });
  if (!zoned.toPlainDateTime().equals(local)) throw new RangeError("Nonexistent Helsinki time");
  return zoned.toInstant().toString();
}
