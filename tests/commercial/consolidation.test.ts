import { PGlite } from "@electric-sql/pglite";

import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";

const migrationRoot = "supabase/migrations/";
async function apply(db: PGlite, files: string[]) {
  for (const file of files) await db.exec(await readFile(migrationRoot + file, "utf8"));
}
const functions = () =>
  `select proname,pg_get_functiondef(oid) as definition from pg_proc where pronamespace='public'::regnamespace and proname in('gh_commercial_release','gh_commercial_offer') order by proname`;
async function snapshot(db: PGlite) {
  const tables = await db.query<{ name: string }>(
    "select schemaname||'.'||tablename as name from pg_tables where schemaname='public' or (schemaname='gh_private' and tablename='commercial_active_catalogs') order by schemaname,tablename",
  );
  const state: Record<string, unknown> = {};
  for (const { name } of tables.rows) {
    assert.match(name, /^[a-z_]+\.[a-z_]+$/);
    state[name] = (await db.query(`select to_jsonb(t) as row from ${name} t order by to_jsonb(t)::text`)).rows;
  }
  return state;
}
test("upgrade existing master-data production first preserves records, active price and functions; both orders yield same catalog", async () => {
  const db = new PGlite(),
    fresh = new PGlite();
  try {
    const { catalogSql } = await import("../../scripts/crm-evidence-readiness.mjs");
    const files = (await readdir(migrationRoot)).filter((n) => n.endsWith(".sql")).sort();
    const master = files.find((n) => n.includes("_gh_master_data_database_enforcement_v1"));
    assert.ok(master);
    assert.equal(files.length, 12);
    for (const instance of [db, fresh])
      await instance.exec(await readFile("supabase/tests/rbac/postgres-auth-fixture.sql", "utf8"));
    // Rehearse the production order, not a renamed/replayed installed migration.
    for (const file of files.slice(0, 7)) {
      if (file.includes("_revenue_engine_database_v1"))
        await db.exec(await readFile("supabase/tests/revenue/upgrade-fixture.sql", "utf8"));
      await apply(db, [file]);
    }
    await apply(db, [master]);
    const acceptance = await readFile("supabase/tests/commercial/acceptance.sql", "utf8");
    assert.match(acceptance, /rollback;\s*$/);
    // Synthetic rows are committed ONLY inside this disposable memory database.
    await db.exec(acceptance.replace(/rollback;\s*$/, "commit;"));
    const before = await snapshot(db),
      protectedFunctions = await db.query(functions());
    const delta = files.filter((n, i) => i >= 7 && n !== master);
    assert.equal(delta.length, 4);
    await apply(db, delta);
    assert.deepEqual(
      (await db.query(functions())).rows,
      protectedFunctions.rows,
      "Price RPC definitions must stay byte-equivalent",
    );
    const after = await snapshot(db);
    for (const [table, rows] of Object.entries(before)) {
      const preserved =
        table === "public.prospects"
          ? (after[table] as { row: Record<string, unknown> }[]).map(({ row }) => {
              assert.equal(row.workflow_stage, "PROSPECT", "Legacy prospects must not become auto-approved");
              const { workflow_stage: _stage, ...oldColumns } = row;
              return { row: oldColumns };
            })
          : after[table];
      assert.deepEqual(preserved, rows, `${table} historical values modified by guard upgrade`);
    }
    for (const table of [
      "public.commercial_evidence_sources",
      "public.commercial_evidence_events",
      "public.commercial_handoffs",
      "public.crm_contact_imports",
    ])
      assert.deepEqual(after[table], []);
    await apply(fresh, files);
    assert.deepEqual(
      (await db.query(catalogSql)).rows,
      (await fresh.query(catalogSql)).rows,
      "DDL must converge across real production-first and fresh chronological install",
    );
  } finally {
    await db.close();
    await fresh.close();
  }
});
