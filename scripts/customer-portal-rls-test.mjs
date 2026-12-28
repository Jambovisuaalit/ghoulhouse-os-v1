import { PGlite } from "@electric-sql/pglite";

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Runs on disposable PostgreSQL only. No API credentials, no production writes.
const db = new PGlite();
const ids = Array.from({ length: 14 }, (_, i) => "30000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"));
const [a, b, pending, revoked, org1, org2, co1, co2, co3, access1, access2, access3, access4, access5] = ids;
const count = async (sql, params = []) => Number((await db.query(sql, params)).rows[0].n);
const selectCount = (table, where = "", params = []) =>
  count("SELECT count(*) AS n FROM public." + table + " " + where, params);
async function subject(user, anonymous = false) {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)", [
    user,
    JSON.stringify({ is_anonymous: anonymous }),
  ]);
  await db.exec("SET ROLE authenticated");
}
try {
  await db.exec(
    await readFile(new URL("../supabase/tests/portal/production-policy-fixture.sql", import.meta.url), "utf8"),
  );
  for (const id of [a, b, pending, revoked]) await db.query("INSERT INTO auth.users VALUES($1)", [id]);
  for (const [org, co] of [
    [org1, co1],
    [org1, co2],
    [org2, co3],
  ])
    await db.query("INSERT INTO public.crm_companies VALUES($1,$2)", [org, co]);
  for (const [id, org, co, user, status] of [
    [access1, org1, co1, a, "active"],
    [access2, org1, co2, b, "active"],
    [access3, org2, co3, b, "active"],
    [access4, org1, co1, pending, "pending"],
    [access5, org1, co1, revoked, "revoked"],
  ])
    await db.query(
      "INSERT INTO public.customer_portal_access(id,organization_id,company_id,user_id,invited_email,status,activated_at,revoked_at) VALUES($1,$2,$3,$4::uuid,$4::uuid::text||'@example.invalid',$5,CASE WHEN $5='active' THEN now() END,CASE WHEN $5='revoked' THEN now() END)",
      [id, org, co, user, status],
    );
  for (const [org, co, service, status] of [
    [org1, co1, "digital_launch", "active"],
    [org1, co1, "social_media", "revoked"],
    [org1, co2, "social_media", "active"],
    [org2, co3, "digital_launch", "active"],
  ])
    await db.query(
      "INSERT INTO public.customer_portal_service_entitlements(organization_id,company_id,service_code,status,revoked_at) VALUES($1,$2,$3,$4,CASE WHEN $4='revoked' THEN now() END)",
      [org, co, service, status],
    );
  await db.query("INSERT INTO public.customer_portal_onboarding(access_id,current_step) VALUES($1,2),($2,3),($3,4)", [
    access1,
    access2,
    access3,
  ]);
  await subject(a);
  assert.equal(await selectCount("customer_portal_access"), 1);
  assert.deepEqual(
    (await db.query("SELECT company_id,service_code FROM public.customer_portal_service_entitlements")).rows,
    [{ company_id: co1, service_code: "digital_launch" }],
  );
  assert.equal(await selectCount("customer_portal_service_entitlements", "WHERE company_id=$1", [co2]), 0);
  assert.equal(await selectCount("customer_portal_service_entitlements", "WHERE organization_id=$1", [org2]), 0);
  assert.equal(await selectCount("customer_portal_onboarding"), 1);
  assert.equal(await selectCount("customer_portal_onboarding", "WHERE access_id=$1", [access2]), 0);
  assert.deepEqual(
    (
      await db.query(
        "UPDATE public.customer_portal_onboarding SET current_step=5 WHERE access_id=$1 RETURNING current_step",
        [access2],
      )
    ).rows,
    [],
  );
  await assert.rejects(
    db.query(
      "INSERT INTO public.customer_portal_onboarding(access_id,onboarding_version,current_step) VALUES($1,1,1)",
      [access4],
    ),
  );
  await assert.rejects(
    db.query("UPDATE public.customer_portal_service_entitlements SET status='active' WHERE company_id=$1", [co1]),
  );
  await assert.rejects(db.query("UPDATE public.customer_portal_access SET status='active' WHERE id=$1", [access4]));
  assert.deepEqual(
    (
      await db.query(
        "UPDATE public.customer_portal_onboarding SET current_step=3 WHERE access_id=$1 RETURNING current_step",
        [access1],
      )
    ).rows,
    [{ current_step: 3 }],
  );
  await subject(b);
  assert.equal(await selectCount("customer_portal_access"), 2);
  assert.equal(await selectCount("customer_portal_service_entitlements"), 2);
  assert.equal(await selectCount("customer_portal_service_entitlements", "WHERE company_id=$1", [co1]), 0);
  assert.equal(await selectCount("customer_portal_onboarding", "WHERE access_id=$1", [access1]), 0);
  assert.equal(
    (await db.query("SELECT current_step FROM public.customer_portal_onboarding WHERE access_id=$1", [access2])).rows[0]
      .current_step,
    3,
  );
  for (const [id, anonymous] of [
    [pending, false],
    [revoked, false],
    [a, true],
  ]) {
    await subject(id, anonymous);
    for (const t of ["customer_portal_access", "customer_portal_service_entitlements", "customer_portal_onboarding"])
      assert.equal(await selectCount(t), 0);
  }
  // Regression: the deployed skipped_at column initially has no client write grant.
  await subject(a);
  await assert.rejects(
    db.query("UPDATE public.customer_portal_onboarding SET skipped_at=now() WHERE access_id=$1", [access1]),
  );
  await db.exec("RESET ROLE");
  await db.exec(
    await readFile(new URL("../supabase/candidates/GH_PORTAL_ONBOARDING_SKIP_GRANT_V1.sql", import.meta.url), "utf8"),
  );
  await subject(a);
  const skipped = (
    await db.query(
      "UPDATE public.customer_portal_onboarding SET skipped_at=now() WHERE access_id=$1 RETURNING current_step,completed_at,skipped_at",
      [access1],
    )
  ).rows[0];
  assert.equal(skipped.current_step, 3);
  assert.equal(skipped.completed_at, null);
  assert.ok(skipped.skipped_at);
  assert.deepEqual(
    (
      await db.query(
        "UPDATE public.customer_portal_onboarding SET skipped_at=now() WHERE access_id=$1 RETURNING access_id",
        [access2],
      )
    ).rows,
    [],
  );
  await assert.rejects(
    db.query("UPDATE public.customer_portal_onboarding SET current_step=5, completed_at=now() WHERE access_id=$1", [
      access1,
    ]),
  );
  const completed = (
    await db.query(
      "UPDATE public.customer_portal_onboarding SET current_step=5,skipped_at=null,completed_at=now() WHERE access_id=$1 RETURNING current_step,completed_at,skipped_at",
      [access1],
    )
  ).rows[0];
  assert.equal(completed.current_step, 5);
  assert.ok(completed.completed_at);
  assert.equal(completed.skipped_at, null);
  await db.exec("RESET ROLE; SET ROLE anon");
  for (const t of ["customer_portal_access", "customer_portal_service_entitlements", "customer_portal_onboarding"])
    await assert.rejects(selectCount(t));
  console.log(
    "PASS 37 isolated PostgreSQL RLS and skip-state assertions (actual production portal definitions captured 28.12.2026)",
  );
} finally {
  await db.close();
}
