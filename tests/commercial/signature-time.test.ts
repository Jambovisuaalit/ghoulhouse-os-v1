import { contractReference } from "../../src/lib/commercial/contract-reference";
import { signatureInstant } from "../../src/lib/commercial/signature-time";
import assert from "node:assert/strict";
import { test } from "node:test";

test("signature time uses Helsinki independently of server time zone", () => {
  for (const zone of ["UTC", "America/New_York", "Asia/Tokyo"]) {
    const previous = process.env.TZ;
    try {
      process.env.TZ = zone;
      assert.equal(signatureInstant({ signed_date: "2026-12-28", signed_time: "09:00" }), "2026-12-28T07:00:00Z");
      assert.equal(signatureInstant({ signed_date: "2026-07-28", signed_time: "09:00" }), "2026-07-28T06:00:00Z");
    } finally {
      if (previous === undefined) delete process.env.TZ;
      else process.env.TZ = previous;
    }
  }
});
test("spring's missing hour is rejected even with an explicit occurrence", () => {
  for (const signed_occurrence of ["auto", "earlier", "later"]) {
    assert.throws(() => signatureInstant({ signed_date: "2026-03-29", signed_time: "03:30", signed_occurrence }));
  }
  assert.equal(signatureInstant({ signed_date: "2026-03-29", signed_time: "02:59" }), "2026-03-29T00:59:00Z");
  assert.equal(signatureInstant({ signed_date: "2026-03-29", signed_time: "04:00" }), "2026-03-29T01:00:00Z");
});
test("autumn's repeated hour requires a choice and preserves both actual instants", () => {
  const time = { signed_date: "2026-10-25", signed_time: "03:30" };
  assert.throws(() => signatureInstant(time));
  assert.equal(signatureInstant({ ...time, signed_occurrence: "earlier" }), "2026-10-25T00:30:00Z");
  assert.equal(signatureInstant({ ...time, signed_occurrence: "later" }), "2026-10-25T01:30:00Z");
});
test("invalid calendar values, offsets and legacy UTC input cannot bypass local time validation", () => {
  for (const input of [
    { signed_date: "2026-02-30", signed_time: "12:00" },
    { signed_date: "2026-01-01", signed_time: "24:00" },
    { signed_date: "2026-01-01", signed_time: "12:00Z" },
    { signed_date: "2026-01-01", signed_time: "12:00", signed_occurrence: "compatible" },
    { signed_at: "2026-01-01T12:00:00Z" },
    {},
  ])
    assert.throws(() => signatureInstant(input));
});
test("contract references are stable and lossless, including UUIDs with the same prefix", () => {
  const ids = ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"];
  for (const id of ids) {
    const reference = contractReference(id);
    assert.match(reference, /^SOP-(?:[0-9A-Z]{5}-){4}[0-9A-Z]{5}$/);
    // Decode every base-36 digit without a floating point round trip.
    const decoded = [...reference.slice(4).replaceAll("-", "")].reduce(
      (value, digit) => value * BigInt(36) + BigInt(parseInt(digit, 36)),
      BigInt(0),
    );
    assert.equal(decoded.toString(16).padStart(32, "0"), id.replaceAll("-", ""));
    assert.equal(contractReference(id.toUpperCase()), reference);
  }
  assert.notEqual(contractReference(ids[0]), contractReference(ids[1]));
  assert.throws(() => contractReference("not-a-contract"));
});
