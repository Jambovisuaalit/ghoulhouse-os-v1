import { NextRequest } from "next/server";

import { POST as selectOrganization } from "../../src/app/workspace/organization/route";
import { POST as saveProfile } from "../../src/app/workspace/profile/save/route";
import { routePermissions } from "../../src/lib/navigation/access";
import { requestClient } from "../../src/lib/supabase/core";
import { loadWorkspace, ownProfile, WorkspaceDenied, WorkspaceUnavailable } from "../../src/lib/workspace/context";
import { startAuthFixture } from "./fixture";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

let fixture: Awaited<ReturnType<typeof startAuthFixture>>;
const origin = "http://127.0.0.1:3100";
before(async () => {
  fixture = await startAuthFixture();
  process.env.GH_OS_AUTH_ENABLED = "true";
  process.env.GH_OS_APP_ORIGIN = origin;
  process.env.NEXT_PUBLIC_SUPABASE_URL = fixture.url;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = fixture.key;
});
after(async () => fixture.stop());
const control = (body: Record<string, unknown>) =>
  fetch(`${fixture.url}/_control`, { method: "POST", body: JSON.stringify(body) });
async function signedIn() {
  await control({ reset: true });
  const account = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  const jar = new Map<string, string>();
  const client = requestClient({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    setAll: (updates) => {
      for (const c of updates) jar.set(c.name, c.value);
    },
  });
  const { error } = await client.auth.signInWithPassword({ email: account.email, password: account.password });
  assert.equal(error, null);
  const request = (path: string, form: Record<string, string>, extraCookie = "") =>
    new NextRequest(`${origin}${path}`, {
      method: "POST",
      headers: {
        origin,
        "content-type": "application/x-www-form-urlencoded",
        cookie:
          [...jar].map(([k, v]) => `${k}=${v}`).join("; ") +
          `; gh-os-active-organization=${account.orgA}` +
          extraCookie,
      },
      body: new URLSearchParams(form),
    });
  return { client, request, account };
}

test("SDK query returns only current verified user's active organizations; no implicit default", async () => {
  const { client, account } = await signedIn();
  const state = await loadWorkspace(client, undefined);
  assert.equal(state.userId, account.userId);
  assert.equal(state.organizations.length, 2);
  assert.equal(state.active, null);
  assert.equal((await loadWorkspace(client, account.orgB)).active?.id, account.orgB);
  assert.equal((await loadWorkspace(client, account.foreignOrg)).active, null);
});
test("selection POST rejects foreign org, stores only permitted id in HttpOnly cookie", async () => {
  const { request, account } = await signedIn();
  const denied = await selectOrganization(request("/workspace/organization", { organization_id: account.foreignOrg }));
  assert.equal(denied.status, 403);
  assert.equal(denied.cookies.get("gh-os-active-organization"), undefined);
  const allowed = await selectOrganization(request("/workspace/organization", { organization_id: account.orgA }));
  assert.equal(allowed.status, 303);
  assert.equal(allowed.cookies.get("gh-os-active-organization")?.value, account.orgA);
  assert.equal(allowed.cookies.get("gh-os-active-organization")?.httpOnly, true);
});
test("suspended membership immediately removed; selected cookie never overrides membership", async () => {
  const { client, request, account } = await signedIn();
  await control({ suspendedA: true });
  assert.equal((await loadWorkspace(client, account.orgA)).active, null);
  assert.equal(
    (
      await selectOrganization(
        request(
          "/workspace/organization",
          { organization_id: account.orgA },
          `; gh-os-active-organization=${account.orgA}`,
        ),
      )
    ).status,
    403,
  );
});
test("member-less identity can view own profile, not invent organization access", async () => {
  const { client, account } = await signedIn();
  await control({ noMemberships: true });
  assert.deepEqual((await loadWorkspace(client, account.orgA)).organizations, []);
  assert.equal((await ownProfile(client, account.userId))?.id, account.userId);
});
test("data outage fails closed, never converted to an empty successful membership list", async () => {
  const { client } = await signedIn();
  await control({ dataUnavailable: true });
  await assert.rejects(loadWorkspace(client, undefined), WorkspaceUnavailable);
});
test("invalid identity cannot load organizations", async () => {
  const { client } = await signedIn();
  await control({ revoked: true });
  await assert.rejects(loadWorkspace(client, undefined), WorkspaceDenied);
});
test("own display name persists, caller-supplied subject/role/org fields ignored", async () => {
  const { client, request, account } = await signedIn();
  const result = await saveProfile(
    request("/workspace/profile/save", {
      display_name: "  Päivitetty nimi  ",
      id: account.foreignOrg,
      role: "management",
      organization_id: account.foreignOrg,
    }),
  );
  assert.equal(result.status, 303);
  assert.equal((await ownProfile(client, account.userId))?.display_name, "Päivitetty nimi");
});
test("invalid name, missing profile and empty write result never claim success", async () => {
  const { request } = await signedIn();
  assert.equal((await saveProfile(request("/workspace/profile/save", { display_name: "  " }))).status, 400);
  assert.equal((await saveProfile(request("/workspace/profile/save", { display_name: "x".repeat(121) }))).status, 400);
  await control({ profileExists: false });
  assert.equal((await saveProfile(request("/workspace/profile/save", { display_name: "Name" }))).status, 503);
  await control({ profileExists: true, emptyWrites: true });
  assert.equal((await saveProfile(request("/workspace/profile/save", { display_name: "Name" }))).status, 503);
});
test("CSRF denied and responses private/no-store", async () => {
  const { request, account } = await signedIn();
  const cross = request("/workspace/organization", { organization_id: account.orgA });
  cross.headers.set("origin", "https://example.invalid");
  const denied = await selectOrganization(cross);
  assert.equal(denied.status, 403);
  assert.match(denied.headers.get("cache-control") ?? "", /no-store/);
});

test("unexpected foreign-subject membership response is rejected before exposing organizations", async () => {
  const { client } = await signedIn();
  await control({ wrongSubject: true });
  await assert.rejects(loadWorkspace(client, undefined), WorkspaceUnavailable);
});

test("HTTP route permissions mirror create, update and sensitive read guards", () => {
  assert.deepEqual(routePermissions("/workspace/hr/overview"), ["hr.read"]);
  assert.deepEqual(routePermissions("/workspace/finance/overview"), ["finance.read"]);
  assert.deepEqual(routePermissions("/workspace/commercial/generator"), ["sales.read", "sales.create"]);
  assert.deepEqual(routePermissions("/workspace/sales/contact"), ["sales.read", "sales.update"]);
  assert.deepEqual(routePermissions("/workspace/crm/import"), ["sales.read", "sales.create"]);
  assert.deepEqual(routePermissions("/workspace/projects/create"), ["production.read", "production.create"]);
  assert.deepEqual(routePermissions("/workspace/organization/member/unknown"), ["organization.members_read"]);
});
