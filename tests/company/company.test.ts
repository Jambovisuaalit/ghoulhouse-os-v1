import { loadCompanyRegistry, registryPage } from "../../src/lib/crm/company-registry";
import { loadCompanyWork } from "../../src/lib/crm/company-work";
import { businessIdSchema, companySchema, parseCompanyCsv } from "../../src/lib/crm/production";
import { checksSchema, nextAction, opportunityUpdate, sourceUrl } from "../../src/lib/crm/workflow";
import { loadManagementOverview } from "../../src/lib/dashboard/management-overview";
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
  assert.throws(() => parseCompanyCsv(`business_id;name;municipality\n${"1234567-1;Synthetic;Helsinki\n".repeat(51)}`));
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

test("registry page math clamps out-of-range requests and handles empty results", () => {
  assert.deepEqual(registryPage(6, 303), { page: 6, pages: 7, from: 300, to: 349 });
  assert.deepEqual(registryPage(99, 303), registryPage(6, 303));
  assert.deepEqual(registryPage(-1, 0), { page: 0, pages: 1, from: 0, to: 49 });
});

test("registry loads exact total, stable 50-row pages, filtered count, owner and timestamp through authenticated SDK", async () => {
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
    await client.rpc("gh_has_permission", { p_org: account.orgA, p_permission: "sales.read" });
    const weights = [7, 9, 10, 5, 8, 4, 2];
    const ids = Array.from({ length: 70 }, (_, i) => String(8000000 + i))
      .map((prefix) => {
        const rem = weights.reduce((sum, w, j) => sum + w * Number(prefix[j]), 0) % 11;
        return rem === 1 ? null : `${prefix}-${rem === 0 ? 0 : 11 - rem}`;
      })
      .filter((id): id is string => id !== null)
      .slice(0, 55);
    await store.db.query("select set_config('request.jwt.claim.sub',$1,false)", [account.userId]);
    for (const [i, id] of ids.entries())
      await store.db.query(
        "insert into public.crm_companies(organization_id,business_id,name,assigned_to) values($1,$2,$3,$4)",
        [account.orgA, id, `Registry ${String(i).padStart(2, "0")}`, i === 0 ? account.userId : null],
      );
    await store.db.query(
      "insert into public.crm_companies(organization_id,business_id,name) values($1,$2,'Foreign company')",
      [account.orgB, ids[0]],
    );
    const first = await loadCompanyRegistry(client, account.orgA, { page: 0, term: "" });
    assert.equal(first.total, 55);
    assert.equal(first.count, 55);
    assert.equal(first.companies.length, 50);
    assert.equal(first.pages, 2);
    assert.equal(first.companies[0].ownerName, "Fixture seller");
    assert.equal(first.ownersAvailable, true);
    assert.ok(Number.isFinite(Date.parse(first.companies[0].updated_at)));
    const second = await loadCompanyRegistry(client, account.orgA, { page: 99, term: "" });
    assert.equal(second.page, 1);
    assert.equal(second.companies.length, 5);
    assert.equal(new Set([...first.companies, ...second.companies].map((c) => c.id)).size, 55);
    const filtered = await loadCompanyRegistry(client, account.orgA, {
      page: 0,
      term: ids[0].replace("-", ""),
      state: "EPÄSELVÄ",
    });
    assert.equal(filtered.count, 1);
    assert.equal(filtered.total, 55);
    assert.equal(filtered.companies[0].business_id, ids[0]);
    const empty = await loadCompanyRegistry(client, account.orgA, { page: 4, term: "Missing" });
    assert.equal(empty.count, 0);
    assert.deepEqual(empty.companies, []);
    const company = first.companies[0].id;
    const before = await loadCompanyWork(client, account.orgA, company);
    assert.equal(before.offers?.count, 0);
    assert.equal(before.contracts?.count, 0);
    assert.equal(before.tasks?.count, 0);
    const prospect = await client
      .from("prospects")
      .insert({ organization_id: account.orgA, company_id: company })
      .select("id")
      .single();
    assert.equal(prospect.error, null);
    const task = await client
      .from("sales_tasks")
      .insert({ organization_id: account.orgA, prospect_id: prospect.data.id, title: "Synthetic task" })
      .select("id")
      .single();
    assert.equal(task.error, null);
    const after = await loadCompanyWork(client, account.orgA, company);
    assert.equal(after.tasks?.count, 1);
    assert.equal(after.tasks?.rows[0].title, "Synthetic task");
    assert.equal(after.offers?.count, 0);
    assert.equal(after.contracts?.count, 0);
    const foreign = await loadCompanyWork(client, account.orgB, company);
    assert.equal(foreign.tasks?.count, 0);
    assert.equal(foreign.opportunities?.count, 0);
    assert.equal(foreign.offers?.count, 0);
  } finally {
    await fixture.stop();
    await store.close();
  }
});

test("management overview reads real PostgreSQL aggregates, distinguishes unavailable from verified zero and preserves tenant rights", async () => {
  const store = await companyDatabase();
  const fixture = await startAuthFixture(store.handler);
  try {
    process.env.GH_OS_AUTH_ENABLED = "true";
    process.env.GH_OS_APP_ORIGIN = "http://127.0.0.1:3100";
    process.env.NEXT_PUBLIC_SUPABASE_URL = fixture.url;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = fixture.key;
    const a = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
    const jar = new Map<string, string>();
    const client = requestClient({
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (updates) => {
        for (const c of updates) jar.set(c.name, c.value);
      },
    });
    assert.equal((await client.auth.signInWithPassword({ email: a.email, password: a.password })).error, null);
    await client.rpc("gh_has_permission", { p_org: a.orgA, p_permission: "sales.read" });
    await store.db.query(
      "insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'management')",
      [a.orgA, a.userId],
    );
    const created = await client
      .from("crm_companies")
      .insert({ organization_id: a.orgA, business_id: "1234567-1", name: "Synthetic unqualified company" })
      .select("id")
      .single();
    assert.equal(created.error, null);
    const summary = await loadManagementOverview(client, a.orgA, a.userId);
    assert.ok(summary);
    for (const id of ["ready", "contacts", "won", "offers", "contracts"]) {
      assert.equal(summary.metrics.find((m) => m.id === id)?.value, 0, id);
      assert.ok(summary.metrics.find((m) => m.id === id)?.readAt, id);
    }
    for (const id of ["cash", "paid", "discovery"])
      assert.equal(summary.metrics.find((m) => m.id === id)?.value, null, id);
    assert.equal(await loadManagementOverview(client, a.orgB, a.userId), null);
    await store.db.exec("revoke execute on function public.gh_finance_overview(uuid,text) from authenticated");
    const partial = await loadManagementOverview(client, a.orgA, a.userId);
    assert.equal(partial?.metrics.find((m) => m.id === "contracts")?.value, null);
    assert.equal(partial?.metrics.find((m) => m.id === "offers")?.readAt, null);
    assert.equal(partial?.metrics.find((m) => m.id === "ready")?.value, 0);
    await store.db.query(
      "delete from public.membership_roles where organization_id=$1 and profile_id=$2 and role_code='sales'",
      [a.orgA, a.userId],
    );
    assert.equal(
      (await loadManagementOverview(client, a.orgA, a.userId))?.metrics.find((m) => m.id === "ready")?.value,
      null,
    );
  } finally {
    await fixture.stop();
    await store.db.close();
  }
});
