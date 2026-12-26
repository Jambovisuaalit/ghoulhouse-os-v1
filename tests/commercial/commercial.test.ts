import { PGlite } from "@electric-sql/pglite";
import { PDFDocument } from "pdf-lib";

import { previewLine } from "../../src/lib/commercial/calculation";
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
    const tables = await db.query<{ name: string }>(
      "select tablename as name from pg_tables where schemaname='public' order by tablename",
    );
    const snapshot = async () => {
      const state: Record<string, unknown> = {};
      for (const { name } of tables.rows) {
        assert.match(name, /^[a-z_][a-z0-9_]*$/);
        const rows = await db.query(
          `select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]'::jsonb) as rows from public."${name}" t`,
        );
        state[name] = rows.rows;
      }
      return state;
    };
    const before = await snapshot();
    let count = 0;
    await db.exec(await readFile("supabase/tests/commercial/acceptance.sql", "utf8"), {
      onNotice: (n) => {
        if (n.message?.startsWith("PASS:")) count++;
      },
    });
    assert.equal(count, 26);
    assert.deepEqual(
      await snapshot(),
      before,
      "Commercial test transaction must leave every public table and audit record unchanged",
    );
  } finally {
    await db.close();
  }
});

test("preview half-up rounding matches PostgreSQL bigint at the largest allowed line values", async () => {
  const db = new PGlite();
  try {
    const samples = [
      [954573800, 9475, 8071],
      [101, 3, 2550],
      [1, 1, 5000],
      [1000000000, 9999, 10000],
      [0, 9999, 2550],
      [75000, 3, 2550],
    ];
    for (const [unit, quantity, tax] of samples) {
      const result = await db.query<{ net: string; tax: string }>(
        "select ($1::bigint*$2::bigint)::text as net, (($1::bigint*$2::bigint*$3::bigint+5000)/10000)::text as tax",
        [unit, quantity, tax],
      );
      const actual = previewLine(unit, quantity, tax);
      assert.equal(actual.netCents, Number(result.rows[0].net));
      assert.equal(actual.taxCents, Number(result.rows[0].tax));
    }
    assert.equal(previewLine(954573800, 9475, 8071).taxCents, 7299885969961);
    for (const args of [
      [-1, 1, 0],
      [1, 1.5, 2550],
      [1, 1, 10001],
      [NaN, 1, 0],
      [1000000001, 1, 0],
      [1, 10000, 0],
    ])
      assert.throws(() => previewLine(args[0], args[1], args[2]));
  } finally {
    await db.close();
  }
});
