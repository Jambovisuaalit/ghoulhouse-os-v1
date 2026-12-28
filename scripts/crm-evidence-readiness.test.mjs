import { PGlite } from "@electric-sql/pglite";

import {
  capabilitySql,
  catalogSql,
  readinessSql,
  referenceCatalogs,
  schemaComparison,
  stageIssuesSql,
  stageSql,
} from "./crm-evidence-readiness.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const reference = await referenceCatalogs();
async function database(count = 12) {
  const db = new PGlite();
  await db.exec(await readFile(new URL("supabase/tests/rbac/postgres-auth-fixture.sql", root), "utf8"));
  for (const entry of reference.manifest.migrations.filter((_, i) =>
    count === "production" ? i < 7 || i === 9 : i < count,
  ))
    await db.exec(await readFile(new URL(`supabase/migrations/${entry.file}`, root), "utf8"));
  return db;
}
for (const [count, label] of [
  [7, "baseline"],
  [8, "operational"],
  [9, "evidence_only"],
  ["production", "production"],
  [10, "combined_before_binding"],
  [11, "before_intake"],
  [12, "candidate"],
]) {
  test(`read-only catalog identifies ${label}, never implies live approval`, async () => {
    const db = await database(count);
    try {
      await db.exec("begin read only");
      const report = (await db.query(schemaComparison(reference.snapshots))).rows[0].gh_os_evidence_schema;
      assert.deepEqual(report.matches, [label]);
      assert.equal(report.read_only, "on");
      assert.equal(report.scope, "catalog_only_not_live_acceptance");
      await db.exec("rollback");
    } finally {
      await db.close();
    }
  });
}
test("detects RLS, constraint, trigger, definition and API privilege drift", async () => {
  const db = await database();
  try {
    await db.exec(`alter table public.commercial_evidence_sources disable row level security;
      alter table public.commercial_evidence_events disable trigger all;
      grant insert on public.commercial_evidence_sources to authenticated;
      alter table public.sales_pipeline_stages drop constraint sales_pipeline_stages_code_check;
      create or replace function public.gh_commercial_gate(p_org uuid,p_opportunity uuid,p_phase text) returns boolean language sql as $$ select true $$;`);
    const report = (await db.query(schemaComparison(reference.snapshots))).rows[0].gh_os_evidence_schema;
    assert.deepEqual(report.matches, []);
    const keys = report.differences.filter((d) => d.target === "candidate").map((d) => d.key);
    for (const prefix of [
      "relation:public.commercial_evidence_sources",
      "trigger:public.commercial_evidence_events.",
      "grant:public.commercial_evidence_sources:authenticated:INSERT",
      "constraint:public.sales_pipeline_stages.sales_pipeline_stages_code_check",
      "function:public.gh_commercial_gate(",
    ])
      assert.ok(
        keys.some((k) => k.startsWith(prefix)),
        prefix,
      );
  } finally {
    await db.close();
  }
});
test("complete generated preflight stays read-only, exposes no member identity and restores session", async () => {
  const db = await database();
  const org = "10000000-0000-4000-8000-000000000001";
  const actor = "20000000-0000-4000-8000-000000000001";
  try {
    await db.exec(`create schema supabase_migrations;
      create table supabase_migrations.schema_migrations(version text,name text,statements text[]);
      insert into auth.users(id,email) values('${actor}','synthetic@example.invalid');
      insert into public.profiles(id,display_name) values('${actor}','SYNTHETIC PRIVATE NAME');
      insert into public.organizations(id,name) values('${org}','Synthetic');
      insert into public.memberships(organization_id,profile_id) values('${org}','${actor}');
      insert into public.membership_roles(organization_id,profile_id,role_code) values('${org}','${actor}','management');
      insert into public.sales_pipeline_stages(organization_id,code,label,position,outcome) values
        ('${org}','proposal','Tarjous',1,'open'),('${org}','deal_closed','Voitettu',2,'won'),('${org}','custom_offer','Oma vaihe',3,'open');`);
    const before = JSON.stringify((await db.query(catalogSql)).rows);
    const results = await db.exec(readinessSql(reference));
    assert.equal((await db.query("show transaction_read_only")).rows[0].transaction_read_only, "off");
    assert.equal(JSON.stringify((await db.query(catalogSql)).rows), before);
    assert.ok(!JSON.stringify(results).includes(actor));
    assert.ok(!JSON.stringify(results).includes("PRIVATE NAME"));
    const stages = (await db.query(stageSql)).rows[0].gh_os_evidence_stages.stages;
    assert.equal(stages.find((s) => s.code === "proposal").guard_phase, "proposal");
    assert.equal(stages.find((s) => s.code === "deal_closed").guard_phase, "won");
    assert.equal(stages.find((s) => s.code === "custom_offer").guard_phase, "MANUAL_MAPPING_REQUIRED");
    const issues = (await db.query(stageIssuesSql)).rows[0].gh_os_stage_reconciliation;
    assert.ok(issues.some((i) => i.reason === "NONCANONICAL_STAGE:custom_offer"));
    assert.ok(issues.some((i) => i.reason === "MISSING_EDGE:proposal->won"));
    const capacity = (await db.query(capabilitySql)).rows[0].gh_os_evidence_capacity[0];
    assert.equal(capacity.inspectors, 1);
    assert.equal(capacity.verifiers, 0); // Management does NOT imply sales.read.
    await db.exec(
      `insert into public.membership_roles(organization_id,profile_id,role_code) values('${org}','${actor}','sales')`,
    );
    assert.equal((await db.query(capabilitySql)).rows[0].gh_os_evidence_capacity[0].verifiers, 1);
    assert.equal(capacity.separation_of_duties, "INSUFFICIENT_CAPACITY");
    await db.exec(`update public.memberships set status='suspended' where organization_id='${org}'`);
    assert.deepEqual((await db.query(capabilitySql)).rows[0].gh_os_evidence_capacity, []);
    await db.exec("begin read only");
    await assert.rejects(db.exec("insert into public.organizations(name) values('forbidden')"), /read.only/i);
    await db.exec("rollback");
  } finally {
    await db.close();
  }
});
