import { requestClient } from "../../src/lib/supabase/core";
import { permittedRoutes } from "../../src/lib/workspace/navigation";
import { opportunitySummary, ownTasks, searchSales } from "../../src/lib/workspace/sales-data";
import { startAuthFixture } from "./fixture";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

let fixture: Awaited<ReturnType<typeof startAuthFixture>>;
const calls: URL[] = [];
before(async () => {
  fixture = await startAuthFixture(async ({ url }) => {
    if (!url.pathname.startsWith("/rest/v1/") || url.pathname.includes("rpc/")) return null;
    calls.push(url);
    return { status: 200, data: [] };
  });
  process.env.GH_OS_AUTH_ENABLED = "true";
  process.env.GH_OS_APP_ORIGIN = "http://127.0.0.1:3100";
  process.env.NEXT_PUBLIC_SUPABASE_URL = fixture.url;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = fixture.key;
});
after(async () => fixture.stop());
async function client() {
  await fetch(`${fixture.url}/_control`, { method: "POST", body: JSON.stringify({ reset: true }) });
  const account = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  const jar = new Map<string, string>();
  const sdk = requestClient({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    setAll: (rows) => {
      for (const r of rows) jar.set(r.name, r.value);
    },
  });
  assert.equal((await sdk.auth.signInWithPassword({ email: account.email, password: account.password })).error, null);
  return { sdk, account };
}
test("technical-only sidebar contains no HR, finance, CRM or customer modules", () => {
  const routes = permittedRoutes(["technical.read"]);
  assert.ok(routes.some((r) => r.href === "/workspace/settings"));
  assert.equal(
    routes.some((r) => r.href.startsWith("/workspace/admin/")),
    false,
  );
  assert.equal(
    routes.some((r) => /\/(crm|commercial|finance|hr|accounts)\//.test(r.href)),
    false,
  );
});
test("sales navigation exposes existing work routes but not HR or finance", () => {
  const routes = permittedRoutes(["sales.read"]);
  assert.ok(routes.some((r) => r.href === "/workspace/crm/companies"));
  assert.ok(routes.some((r) => r.href === "/workspace/tasks"));
  assert.equal(
    routes.some((r) => /\/(finance|hr|admin)\//.test(r.href)),
    false,
  );
});
test("search is denied before any data query without sales permission", async () => {
  const { sdk, account } = await client();
  calls.length = 0;
  await assert.rejects(searchSales(sdk, account.orgA, "company"));
  assert.equal(calls.length, 0);
});
test("search scopes EVERY source to current org, binds escaped wildcard term and enforces result limits", async () => {
  const { sdk, account } = await client();
  await fetch(`${fixture.url}/_control`, { method: "POST", body: JSON.stringify({ permissions: ["sales.read"] }) });
  calls.length = 0;
  const groups = await searchSales(sdk, account.orgA, "  Acme%_\\  ");
  assert.equal(groups.length, 4);
  assert.equal(calls.length, 4);
  for (const url of calls) {
    assert.equal(url.searchParams.get("organization_id"), `eq.${account.orgA}`);
    assert.equal(url.searchParams.get("limit"), "20");
    assert.equal(
      url.searchParams.get(
        url.pathname.endsWith("crm_companies") || url.pathname.endsWith("crm_contacts") ? "name" : "title",
      ),
      "ilike.%Acme%",
    );
  }
});
test("short query performs no data requests, wildcard-only input cannot dump all records", async () => {
  const { sdk, account } = await client();
  await fetch(`${fixture.url}/_control`, { method: "POST", body: JSON.stringify({ permissions: ["sales.read"] }) });
  calls.length = 0;
  assert.deepEqual(await searchSales(sdk, account.orgA, "%_\\"), []);
  assert.equal(calls.length, 0);
});
test("own tasks require permission and bind caller subject as well as organization", async () => {
  const { sdk, account } = await client();
  calls.length = 0;
  await assert.rejects(ownTasks(sdk, account.orgA, account.userId));
  await fetch(`${fixture.url}/_control`, { method: "POST", body: JSON.stringify({ permissions: ["sales.read"] }) });
  assert.deepEqual(await ownTasks(sdk, account.orgA, account.userId), []);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].searchParams.get("assigned_to"), `eq.${account.userId}`);
  assert.equal(calls[0].searchParams.get("organization_id"), `eq.${account.orgA}`);
});

test("operational navigation has no demo modules even with every permission", () => {
  const routes = permittedRoutes([
    "sales.read",
    "management.read",
    "accounts.read",
    "production.read",
    "finance.read",
    "hr.read",
    "technical.read",
    "organization.members_read",
  ]);
  assert.equal(
    routes.some((r) => /\/(accounts|projects|production|assets|finance|hr|reports|admin|dashboard)\//.test(r.href)),
    false,
  );
  assert.ok(routes.some((r) => r.href === "/workspace/commercial/catalog"));
  assert.ok(routes.some((r) => r.href === "/workspace/commercial/evidence"));
});
test("dashboard never equates unavailable or all-unknown opportunity values with zero", () => {
  assert.deepEqual(opportunitySummary(null), { totalCents: null, missingValues: 0 });
  assert.deepEqual(opportunitySummary([]), { totalCents: 0, missingValues: 0 });
  const row = {
    id: "00000000-0000-4000-8000-000000000001",
    company_id: "00000000-0000-4000-8000-000000000002",
    prospect_id: "00000000-0000-4000-8000-000000000003",
    title: "Synthetic",
    stage_id: "00000000-0000-4000-8000-000000000004",
    assigned_to: "00000000-0000-4000-8000-000000000005",
    next_action: "Next",
    estimated_monthly_value_cents: null,
  };
  assert.deepEqual(opportunitySummary([row]), { totalCents: null, missingValues: 1 });
  assert.deepEqual(opportunitySummary([row, { ...row, estimated_monthly_value_cents: 75000 }]), {
    totalCents: 75000,
    missingValues: 1,
  });
});
