import { businessIdSchema, companySchema, parseCompanyCsv } from "../../src/lib/crm/production";
import { checksSchema, nextAction, opportunityUpdate, sourceUrl } from "../../src/lib/crm/workflow";
import { requestClient } from "../../src/lib/supabase/core";
import { startAuthFixture } from "../auth/fixture";
import { companyDatabase } from "./database";
import assert from "node:assert/strict";
import { test } from "node:test";

test("Y-tunnus canonicalization and checksum", () => {
  assert.equal(businessIdSchema.parse(" 12345671 "), "1234567-1");
  assert.equal(businessIdSchema.safeParse("1234567-8").success, false);
  assert.equal(businessIdSchema.safeParse("1234567-1 OR true").success, false);
});
test("bounded CSV remains canonical, no overwritten duplicate rows", () => {
  assert.equal(
    parseCompanyCsv("business_id;name;municipality\n12345671;Synthetic;Helsinki")[0].business_id,
    "1234567-1",
  );
  assert.throws(() => parseCompanyCsv("name;business_id\nSynthetic;1234567-1"));
  assert.throws(() => parseCompanyCsv("business_id;name;municipality\n" + "1234567-1;Synthetic;Helsinki\n".repeat(51)));
});
test("empty action, forged status and unsafe sources rejected", () => {
  for (const value of ["", " ", "x".repeat(501)]) assert.equal(nextAction.safeParse(value).success, false);
  assert.equal(sourceUrl.safeParse("javascript:alert(1)").success, false);
  assert.equal(sourceUrl.safeParse("https://user:password@example.invalid/").success, false);
  assert.equal(
    checksSchema.safeParse({ customer_check: "clear", contact_check: "clear", marketing_check: "approved" }).success,
    false,
  );
  assert.equal(opportunityUpdate.safeParse({ title: "Test", stage_id: "forged", next_action: "Call" }).success, false);
});
test("actual SDK requests persist to PostgreSQL; tenant, approval and optout checks apply below HTTP", async () => {
  const store = await companyDatabase();
  const fixture = await startAuthFixture(store.handler);
  try {
    process.env.GH_OS_AUTH_ENABLED = "true";
    process.env.GH_OS_APP_ORIGIN = "http://127.0.0.1:3100";
    process.env.NEXT_PUBLIC_SUPABASE_URL = fixture.url;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = fixture.key;
    const account = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
    const jar = new Map<string, string>();
    const client = requestClient({
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (updates) => {
        for (const c of updates) jar.set(c.name, c.value);
      },
    });
    assert.equal(
      (await client.auth.signInWithPassword({ email: account.email, password: account.password })).error,
      null,
    );
    assert.equal(
      (await client.rpc("gh_has_permission", { p_org: account.orgA, p_permission: "sales.create" })).data,
      true,
    );
    const created = await client
      .from("crm_companies")
      .insert({
        organization_id: account.orgA,
        business_id: "1234567-1",
        name: "Persisted synthetic",
        municipality: "Helsinki",
      })
      .select("id")
      .single();
    assert.equal(created.error, null);
    assert.ok(created.data?.id);
    const card = await client
      .from("crm_companies")
      .select(
        "id,business_id,name,municipality,website_domain,industry,uusimaa,employees,projects_over_3000,decision_maker_verified,icp_score,status,status_evidence,assigned_to,next_action",
      )
      .eq("organization_id", account.orgA)
      .eq("id", created.data.id)
      .single();
    assert.equal(card.error, null);
    companySchema.parse(card.data);
    for (const [table, fields] of [
      ["crm_contacts", "id,company_id,name,title,email,phone"],
      ["crm_contact_history", "id,kind,channel,note,occurred_at"],
    ]) {
      const read: { data: unknown[] | null; error: unknown } = await client
        .from(table)
        .select(fields)
        .eq("organization_id", account.orgA)
        .eq("company_id", created.data.id);
      assert.equal(read.error, null);
      assert.deepEqual(read.data, []);
    }

    assert.equal(
      (await client.from("crm_companies").select("id,name").eq("organization_id", account.orgA)).data?.[0].name,
      "Persisted synthetic",
    );
    assert.equal(
      (
        await client
          .from("crm_companies")
          .insert({ organization_id: account.orgA, business_id: "1234567-1", name: "Duplicate" })
          .select("id")
          .single()
      ).error?.code,
      "23505",
    );
    assert.equal((await client.from("crm_companies").select("id").eq("organization_id", account.orgB)).data?.length, 0);
    const p = await client
      .from("prospects")
      .insert({ organization_id: account.orgA, company_id: created.data.id })
      .select("id")
      .single();
    assert.equal(p.error, null);
    assert.equal(
      (
        await client
          .from("prospect_reviews")
          .insert({ organization_id: account.orgA, prospect_id: p.data.id, decision: "OK", reason: "Self approval" })
          .select("id")
          .single()
      ).error?.code,
      "42501",
    );
    assert.equal(
      (
        await client
          .from("crm_companies")
          .update({ marketing_check: "clear" })
          .eq("id", created.data.id)
          .select("id")
          .single()
      ).error?.code,
      "42501",
    );
    assert.equal(
      (await client.from("crm_contactable_companies").select("id").eq("organization_id", account.orgA)).data?.length,
      0,
    );
    assert.equal(
      (
        await client
          .from("crm_contact_history")
          .insert({
            organization_id: account.orgA,
            company_id: created.data.id,
            kind: "opt_out",
            channel: "email",
            note: "Synthetic suppression",
          })
          .select("id")
          .single()
      ).error,
      null,
    );
    assert.equal(
      (await client.from("crm_companies").select("status").eq("id", created.data.id).single()).data?.status,
      "ESTO",
    );
    assert.equal(
      (
        await client
          .from("crm_contact_history")
          .insert({
            organization_id: account.orgA,
            company_id: created.data.id,
            kind: "contact",
            channel: "phone",
            note: "Forbidden",
          })
          .select("id")
          .single()
      ).error?.code,
      "23514",
    );
    assert.ok(
      ((await client.from("company_events").select("id").eq("organization_id", account.orgA)).data?.length ?? 0) >= 3,
    );
  } finally {
    await fixture.stop();
    await store.close();
  }
});
