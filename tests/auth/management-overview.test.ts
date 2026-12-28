import { loadManagementOverview, managementMonth } from "../../src/lib/dashboard/management-overview";
import { requestClient } from "../../src/lib/supabase/core";
import { startAuthFixture } from "./fixture";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

let fixture: Awaited<ReturnType<typeof startAuthFixture>>;
let mode = "valid";
const calls: URL[] = [];
const now = new Date("2026-12-28T14:00:00Z");
before(async () => {
  fixture = await startAuthFixture(async ({ url, orgA, orgB }) => {
    const resource = url.pathname.split("/").at(-1);
    if (!resource || resource === "gh_has_permission" || resource === "profiles" || resource === "memberships")
      return null;
    calls.push(url);
    if (mode === "failure") return { status: 503, data: {} };
    if (resource === "gh_finance_overview") {
      if (mode === "malformed") return { status: 200, data: { offers: { count: 0 } } };
      return {
        status: 200,
        data: {
          period_start: "2026-11-30T22:00:00Z",
          period_end: "2026-12-31T22:00:00Z",
          offers: { count: 4, net_cents: 900000, approved_count: 2 },
          contracts: { signed_count: 3, signed_net_cents: 675000, accepted_unsigned_count: 2 },
          stripe: null,
        },
      };
    }
    assert.equal(url.searchParams.get("organization_id"), `eq.${orgA}`);
    const row = { id: "30000000-0000-4000-8000-000000000091", organization_id: mode === "foreign" ? orgB : orgA };
    if (resource === "sales_pipeline_stages")
      return { status: 200, count: mode === "truncated" ? 501 : 1, data: [{ ...row, outcome: "won" }] };
    const count = mode === "zero" ? 0 : 23;
    return {
      status: 200,
      count: mode === "missing-count" ? undefined : count,
      data: mode === "zero" ? [] : [row],
    };
  });
  process.env.GH_OS_AUTH_ENABLED = "true";
  process.env.GH_OS_APP_ORIGIN = "http://127.0.0.1:3100";
  process.env.NEXT_PUBLIC_SUPABASE_URL = fixture.url;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = fixture.key;
});
after(async () => fixture.stop());
async function load(permissions = ["management.read", "sales.read"]) {
  await fetch(`${fixture.url}/_control`, { method: "POST", body: JSON.stringify({ reset: true }) });
  await fetch(`${fixture.url}/_control`, { method: "POST", body: JSON.stringify({ permissions }) });
  const a = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  const jar = new Map<string, string>();
  const client = requestClient({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    setAll: (rows) => {
      for (const row of rows) jar.set(row.name, row.value);
    },
  });
  assert.equal((await client.auth.signInWithPassword({ email: a.email, password: a.password })).error, null);
  calls.length = 0;
  return loadManagementOverview(client, a.orgA, a.userId, now);
}
test("management metrics use exact counts, signed contracts, provenance and no fabricated cash/discovery", async () => {
  mode = "valid";
  const data = await load();
  assert.ok(data);
  const metric = (id: string) => data.metrics.find((item) => item.id === id);
  assert.equal(metric("ready")?.value, 23);
  assert.equal(metric("contacts")?.value, 23);
  assert.equal(metric("won")?.value, 23);
  assert.equal(metric("offers")?.value, 4);
  assert.equal(metric("contracts")?.value, 675000);
  for (const id of ["cash", "discovery", "paid"]) {
    assert.equal(metric(id)?.value, null);
    assert.equal(metric(id)?.readAt, null);
  }
  assert.ok(data.metrics.every((item) => item.source.length > 10));
  assert.ok(metric("ready")?.readAt);
  const activity = calls.find((url) => url.pathname.endsWith("crm_contact_history"));
  assert.equal(activity?.searchParams.get("kind"), "in.(contact,followup)");
  assert.equal(activity?.searchParams.get("occurred_at"), `gte.${data.period.start}`);
  assert.ok(activity?.searchParams.getAll("occurred_at").includes(`lt.${now.toISOString()}`));
});
test("unknown errors, missing counts and foreign rows never become zero; partial stage catalogs fail closed", async () => {
  for (const setting of ["failure", "missing-count", "foreign", "truncated"]) {
    mode = setting;
    const data = await load();
    assert.ok(data);
    assert.equal(data.metrics.find((item) => item.id === "won")?.value, null, setting);
    if (setting !== "truncated") {
      assert.equal(data.metrics.find((item) => item.id === "ready")?.value, null, setting);
      assert.equal(data.metrics.find((item) => item.id === "ready")?.readAt, null, setting);
    }
  }
  mode = "malformed";
  const data = await load();
  assert.equal(data?.metrics.find((item) => item.id === "contracts")?.value, null);
});
test("verified zero remains zero; no sales/management rights perform no protected sales reads", async () => {
  mode = "zero";
  assert.equal((await load())?.metrics.find((item) => item.id === "contacts")?.value, 0);
  mode = "valid";
  const limited = await load(["management.read"]);
  assert.equal(limited?.metrics.find((item) => item.id === "ready")?.value, null);
  assert.ok(!calls.some((url) => !url.pathname.endsWith("gh_finance_overview")));
  assert.equal(await load(["sales.read", "technical.read"]), null);
  assert.equal(calls.length, 0);
});
test("Helsinki calendar month handles year rollover and daylight-saving boundary", () => {
  assert.deepEqual(managementMonth(new Date("2026-12-31T22:30:00Z")), {
    start: "2026-12-31T22:00:00.000Z",
    end: "2027-01-31T22:00:00.000Z",
  });
  assert.deepEqual(managementMonth(new Date("2026-03-15T12:00:00Z")), {
    start: "2026-02-28T22:00:00.000Z",
    end: "2026-03-31T21:00:00.000Z",
  });
});
