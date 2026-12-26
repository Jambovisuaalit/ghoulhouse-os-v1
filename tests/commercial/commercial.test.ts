import { PGlite } from "@electric-sql/pglite";
import { PDFDocument } from "pdf-lib";

import { commercialPdf } from "../../src/lib/commercial/pdf";
import { lineInput, offerRow, productInput } from "../../src/lib/commercial/persistence";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";

const offer = () =>
  offerRow.parse({
    id: randomUUID(),
    company_id: randomUUID(),
    opportunity_id: randomUUID(),
    version: 1,
    title: "Ääkköset ja ehdot",
    created_by: randomUUID(),
    created_at: "2026-12-26T12:00:00Z",
    snapshot: {
      schema_version: 1,
      currency: "EUR",
      rounding: "line_half_up_v1",
      company_id: randomUUID(),
      company_name: "Testiyritys Oy",
      business_id: "1234567-1",
      terms: "Ehdot määritelty katalogissa. Ei allekirjoitettu.",
      lines: [
        {
          name: "Palvelu",
          description: "Kuvaus",
          unit: "kpl",
          quantity: 3,
          net_unit_cents: 101,
          tax_basis_points: 2550,
          net_cents: 303,
          tax_cents: 77,
        },
      ],
      net_cents: 303,
      tax_cents: 77,
      total_cents: 380,
    },
  });
test("explicit price, tax and integer quantity validation, no tax default", () => {
  const product = {
    code: "A",
    name: "Tuote",
    description: "Kuvaus",
    unit: "kpl",
    net_unit_cents: 100,
    tax_basis_points: 2550,
  };
  assert.ok(productInput.safeParse(product).success);
  assert.equal(productInput.safeParse({ ...product, tax_basis_points: undefined }).success, false);
  assert.equal(productInput.safeParse({ ...product, net_unit_cents: -1 }).success, false);
  assert.equal(lineInput.safeParse({ product_id: randomUUID(), quantity: 1.5 }).success, false);
});
test("PDF is parseable, deterministic, multi-page and retains Finnish text without network", async () => {
  const doc = offer();
  const bytes = await commercialPdf(doc, false);
  assert.equal(Buffer.from(bytes).subarray(0, 4).toString(), "%PDF");
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), 1);
  assert.deepEqual(await commercialPdf(doc, false), bytes);
  doc.snapshot.terms = "Sopimusehdot ja hyväksyntä.\n".repeat(150);
  assert.ok((await PDFDocument.load(await commercialPdf(doc, true, randomUUID()))).getPageCount() > 1);
});
test("unsupported PDF characters fail closed, not silently rewritten", async () => {
  const doc = offer();
  doc.snapshot.terms = "Ei tuettu emoji 😀";
  await assert.rejects(commercialPdf(doc, false));
});
test("actual seven-version SQL persistence, version approval and immutable contract snapshot", async () => {
  const db = new PGlite();
  try {
    await db.exec(await readFile("supabase/tests/rbac/postgres-auth-fixture.sql", "utf8"));
    for (const file of (await readdir("supabase/migrations")).filter((f) => f.endsWith(".sql")).sort()) {
      if (file.includes("revenue_engine_database"))
        await db.exec(await readFile("supabase/tests/revenue/upgrade-fixture.sql", "utf8"));
      await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));
    }
    let count = 0;
    await db.exec(await readFile("supabase/tests/commercial/acceptance.sql", "utf8"), {
      onNotice: (n) => {
        if (n.message?.startsWith("PASS:")) count++;
      },
    });
    assert.equal(count, 26);
  } finally {
    await db.close();
  }
});
