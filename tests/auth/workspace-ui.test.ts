import { PERMISSIONS } from "../../src/lib/auth/authorization";
import { contactStateLabels, contactStateTones } from "../../src/lib/crm/presentation";
import { helsinkiDay, permittedRoleHomes } from "../../src/lib/dashboard/role-home";
import { requestClient } from "../../src/lib/supabase/core";
import {
  activeMenuId,
  canonicalNavigationPath,
  commercialNavigation,
  organizationNavigation,
  permittedMenuGroups,
  permittedRoutes,
  routeTitle,
  salesNavigation,
} from "../../src/lib/workspace/navigation";
import { parseResearchBatch, uniqueResearchBatches } from "../../src/lib/workspace/research";
import { loadResearchBatches } from "../../src/lib/workspace/research-data";
import { ownTasks, searchSales, taskId } from "../../src/lib/workspace/sales-data";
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
test("full permissions expose six ordered menus and all 29 operational destinations, exactly once", () => {
  const groups = permittedMenuGroups(PERMISSIONS);
  assert.deepEqual(
    groups.map((g) => g.title),
    ["Työpöytä", "CRM", "Myynti", "Asiakkuudet", "Talous", "Hallinta"],
  );
  assert.deepEqual(
    groups.map((g) => g.routes.length),
    [5, 8, 5, 2, 2, 7],
  );
  const paths = groups.flatMap((group) => group.routes.map((route) => route.href));
  assert.equal(new Set(paths).size, 29);
  assert.ok(permittedRoutes(["management.read"]).some((r) => r.href === "/workspace/content"));
  assert.ok(!permittedRoutes(["sales.read"]).some((r) => r.href === "/workspace/content"));
  assert.ok(
    paths.every(
      (path) =>
        ["/workspace/accounts/customers", "/workspace/finance/overview"].includes(path) ||
        !/\/workspace\/(accounts|finance|hr|projects|production|reports|admin|dashboard|academy|assets)\//.test(path),
    ),
  );
  assert.deepEqual([...commercialNavigation], ["catalog", "offers", "generator", "contracts"]);
  assert.deepEqual([...organizationNavigation], ["overview", "members", "roles", "permissions", "audit"]);
  assert.deepEqual([...salesNavigation], ["kanban"]);
});
test("creation routes require both sales permissions and audit remains independently restricted", () => {
  const writePaths = ["/workspace/crm/create", "/workspace/crm/import", "/workspace/commercial/generator"];
  for (const permissions of [[], ["sales.read"], ["sales.create"]] as const) {
    assert.ok(permittedRoutes(permissions).every((route) => !writePaths.includes(route.href)));
  }
  assert.ok(writePaths.every((path) => permittedRoutes(["sales.read", "sales.create"]).some((r) => r.href === path)));
  const audit = permittedRoutes(["audit.read"]);
  assert.ok(audit.some((r) => r.href === "/workspace/organization/audit"));
  assert.ok(!audit.some((r) => r.href === "/workspace/organization/members"));
  assert.ok(!permittedRoutes(["organization.members_read"]).some((r) => r.href === "/workspace/organization/audit"));
});
test("dedicated roles see honest availability rather than gaining sales or finance data access", () => {
  for (const [permission, groupId] of [
    ["accounts.read", "accounts"],
    ["finance.read", "finance"],
  ] as const) {
    const groups = permittedMenuGroups([permission]);
    const section = groups.find((group) => group.id === groupId);
    assert.ok(section);
    if (permission === "accounts.read") {
      assert.deepEqual(
        section.routes.map((route) => route.href),
        ["/workspace/accounts/customers"],
      );
      assert.equal(section.availability, undefined);
    } else {
      assert.deepEqual(
        section.routes.map((route) => route.href),
        ["/workspace/finance/overview"],
      );
      assert.equal(section.availability, undefined);
    }
    assert.ok(!groups.some((g) => g.id === "crm" || g.id === "sales"));
  }
  assert.ok(permittedRoutes(["management.read"]).some((route) => route.href === "/workspace/accounts/customers"));
  const sales = permittedMenuGroups(["sales.read"]);
  assert.equal(sales.find((g) => g.id === "finance")?.routes[0]?.href, "/workspace/commercial/catalog");
  assert.equal(sales.find((g) => g.id === "finance")?.availability, undefined);
  assert.equal(sales.find((g) => g.id === "accounts")?.routes[0]?.href, "/workspace/commercial/contracts");
});
test("active menus follow the operational destination on deep links and legacy aliases", () => {
  assert.equal(activeMenuId("/workspace/crm/company"), "crm");
  assert.equal(activeMenuId("/workspace/crm/queue"), "sales");
  assert.equal(activeMenuId("/workspace/crm/revenue"), "sales");
  assert.equal(activeMenuId("/workspace/commercial/compare"), "sales");
  assert.equal(activeMenuId("/workspace/commercial/prices"), "finance");
  assert.equal(activeMenuId("/workspace/commercial/contract"), "accounts");
  assert.equal(activeMenuId("/workspace/organization/member/123"), "admin");
  assert.equal(canonicalNavigationPath("/workspace/sales/pipeline"), "/workspace/sales/kanban");
  assert.equal(routeTitle("/workspace/crm/company"), "Yritysprofiili");
  assert.equal(routeTitle("/workspace"), "Työpöytä");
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

test("role home selection respects verified permission and explicit precedence", () => {
  assert.deepEqual(
    permittedRoleHomes(["sales.read"]).map((r) => r.id),
    ["sales"],
  );
  assert.deepEqual(
    permittedRoleHomes(["accounts.read", "sales.read"]).map((r) => r.id),
    ["accounts", "sales"],
  );
  assert.deepEqual(
    permittedRoleHomes(PERMISSIONS).map((r) => r.id),
    ["management", "accounts", "sales"],
  );
  assert.deepEqual(permittedRoleHomes(["management.write", "sales.create"]), []);
});
test("Helsinki daily window follows calendar midnight and daylight saving", () => {
  const winter = helsinkiDay(new Date("2026-12-27T22:30:00Z"));
  assert.equal(winter.start, "2026-12-27T22:00:00.000Z");
  assert.equal(winter.end, "2026-12-28T22:00:00.000Z");
  const spring = helsinkiDay(new Date("2026-03-29T12:00:00Z"));
  assert.equal(spring.start, "2026-03-28T22:00:00.000Z");
  assert.equal(spring.end, "2026-03-29T21:00:00.000Z");
  const autumn = helsinkiDay(new Date("2026-10-25T12:00:00Z"));
  assert.equal(autumn.start, "2026-10-24T21:00:00.000Z");
  assert.equal(autumn.end, "2026-10-25T22:00:00.000Z");
});

test("contact-state presentation is Finnish without changing persisted codes or implying contact permission", () => {
  assert.deepEqual(Object.keys(contactStateLabels).sort(), ["EPÄSELVÄ", "ESTO", "HOLD", "OK"]);
  assert.equal(contactStateLabels.OK, "Tarkistettu");
  assert.equal(contactStateLabels.ESTO, "Kontaktointi estetty");
  assert.equal(contactStateTones.ESTO, "danger");
  assert.equal(contactStateTones.HOLD, "warning");
});

test("legacy PostgreSQL task IDs remain valid without accepting malformed input", () => {
  const legacy = "00000000-0000-0000-0000-000000000123";
  assert.equal(taskId.parse(legacy), legacy);
  assert.equal(taskId.safeParse("not-a-task-id").success, false);
});

test("research is read-only and available to management rather than sales-only accounts", async () => {
  assert.ok(permittedRoutes(["management.read"]).some((r) => r.href === "/workspace/research"));
  assert.ok(!permittedRoutes(["sales.read"]).some((r) => r.href === "/workspace/research"));
  const { sdk, account } = await client();
  calls.length = 0;
  await assert.rejects(loadResearchBatches(sdk, account.orgA));
  assert.equal(calls.length, 0);
  await fetch(fixture.url + "/_control", { method: "POST", body: JSON.stringify({ permissions: ["management.read"] }) });
  assert.deepEqual(await loadResearchBatches(sdk, account.orgA), []);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].pathname.endsWith("/work_tasks"));
  assert.equal(calls[0].searchParams.get("assigned_to"), "eq." + account.userId);
  assert.equal(calls[0].searchParams.get("organization_id"), "eq." + account.orgA);
  assert.equal(calls[0].searchParams.get("limit"), "100");
});
test("research parses only marked company rows, omits free text and deduplicates", () => {
  const description =
    "GH_CALL50_20270101_B1 · Example\n1. Example Oy | 1234567-8 | P\n2. Example Oy | 1234567-8 | ?\n3. Other Oy | 2345678-9 | ?\n4. hidden@example.com | 3456789-0 | P\nFree text: 040 1234567";
  const parsed = parseResearchBatch(description);
  assert.ok(parsed);
  assert.deepEqual(parsed.companies, [
    { name: "Example Oy", businessId: "1234567-8", phoneCandidate: true },
    { name: "Other Oy", businessId: "2345678-9", phoneCandidate: false },
  ]);
  assert.equal(parseResearchBatch("Unrelated task\n" + description), null);
  const unique = uniqueResearchBatches([parsed, parsed, { ...parsed, batch: 2 }]);
  assert.equal(unique.length, 2);
  assert.equal(unique[1].companies.length, 0);
});
