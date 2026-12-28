import { PERMISSIONS } from "../../src/lib/auth/authorization";
import { requestClient } from "../../src/lib/supabase/core";
import {
  commercialNavigation,
  organizationNavigation,
  permittedRoutes,
  salesNavigation,
} from "../../src/lib/workspace/navigation";
import { ownTasks, searchSales } from "../../src/lib/workspace/sales-data";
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
test("technical-only sidebar does not expose unconnected health or business modules", () => {
  const routes = permittedRoutes(["technical.read"]);
  assert.equal(
    routes.some((r) => r.href === "/workspace/admin/health"),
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
test("full permissions expose only the audited operational navigation", () => {
  assert.deepEqual(
    permittedRoutes(PERMISSIONS).map((r) => r.href),
    [
      "/workspace/search",
      "/workspace",
      "/workspace/tasks",
      "/workspace/crm/companies",
      "/workspace/crm/contacts",
      "/workspace/crm/queue",
      "/workspace/sales/kanban",
      "/workspace/commercial/offers",
      "/workspace/commercial/contracts",
      "/workspace/organization/members",
      "/workspace/settings",
    ],
  );
  assert.deepEqual([...commercialNavigation], ["catalog", "offers", "generator", "contracts"]);
  assert.deepEqual([...organizationNavigation], ["overview", "members", "roles", "permissions", "audit"]);
  assert.deepEqual([...salesNavigation], ["kanban"]);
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
