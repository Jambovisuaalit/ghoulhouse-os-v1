import { NextRequest } from "next/server";

import { POST as portalSignIn } from "../../src/app/portal/sign-in/submit/route";
import { startAuthFixture } from "./fixture";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";

const origin = "http://127.0.0.1:3100";
const accessId = randomUUID();
const secondAccessId = randomUUID();
let fixture: Awaited<ReturnType<typeof startAuthFixture>>;
let mode: "active" | "absent" | "ambiguous" | "api-error" | "completed" | "skipped" | "onboarding-error" = "active";
const requests: URL[] = [];
let expectedEmail = "";
before(async () => {
  fixture = await startAuthFixture(async ({ url, userId, accept }) => {
    if (url.pathname === "/rest/v1/customer_portal_access") {
      requests.push(url);
      assert.equal(url.searchParams.get("user_id"), `eq.${userId}`);
      assert.equal(url.searchParams.get("invited_email"), `eq.${expectedEmail}`);
      assert.equal(url.searchParams.get("status"), "eq.active");
      assert.equal(url.searchParams.get("revoked_at"), "is.null");
      assert.equal(url.searchParams.get("limit"), "2");
      if (mode === "api-error") return { status: 503, data: { message: "unavailable" } };
      if (mode === "absent") return { status: 200, data: [] };
      if (mode === "ambiguous") return { status: 200, data: [{ id: accessId }, { id: secondAccessId }] };
      return { status: 200, data: [{ id: accessId }] };
    }
    if (url.pathname === "/rest/v1/customer_portal_onboarding") {
      requests.push(url);
      assert.equal(url.searchParams.get("access_id"), `eq.${accessId}`);
      assert.equal(url.searchParams.get("onboarding_version"), "eq.1");
      if (mode === "onboarding-error") return { status: 503, data: { message: "unavailable" } };
      const completed =
        mode === "completed"
          ? [{ completed_at: "2026-12-28T08:00:00Z", skipped_at: null }]
          : mode === "skipped"
            ? [{ completed_at: null, skipped_at: "2026-12-28T08:00:00Z" }]
            : [];
      return { status: 200, data: accept.includes("vnd.pgrst.object") ? (completed[0] ?? null) : completed };
    }
    return null;
  });
  process.env.GH_OS_AUTH_ENABLED = "true";
  process.env.GH_OS_APP_ORIGIN = origin;
  process.env.NEXT_PUBLIC_SUPABASE_URL = fixture.url;
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = fixture.key;
});
after(async () => fixture.stop());
async function credentials(flags: Record<string, unknown> = {}) {
  await fetch(`${fixture.url}/_control`, { method: "POST", body: JSON.stringify({ reset: true }) });
  await fetch(`${fixture.url}/_control`, { method: "POST", body: JSON.stringify(flags) });
  requests.length = 0;
  const a = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  expectedEmail = a.email;
  return { email: a.email, password: a.password };
}
function post(fields: Record<string, string>, source = origin) {
  return new NextRequest(`${origin}/portal/sign-in/submit`, {
    method: "POST",
    headers: { origin: source, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields),
  });
}
function denied(response: Awaited<ReturnType<typeof portalSignIn>>) {
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), `${origin}/portal/sign-in?status=invalid`);
  assert.ok(
    response.cookies.getAll().every((c) => !c.value),
    "denial must not leave a session",
  );
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
}
test("active customer with incomplete onboarding receives Wizard redirect and private session", async () => {
  mode = "active";
  const response = await portalSignIn(post(await credentials()));
  assert.equal(response.headers.get("location"), `${origin}/portal/onboarding`);
  assert.ok(response.cookies.getAll().some((c) => c.value && c.name.startsWith("gh-os-auth")));
  assert.equal(requests.length, 2);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
});
test("completed own onboarding routes directly to dashboard", async () => {
  mode = "completed";
  const response = await portalSignIn(post(await credentials()));
  assert.equal(response.headers.get("location"), `${origin}/portal`);
  assert.equal(requests.length, 2);
});
test("pending/revoked/foreign access, ambiguous access and database errors deny before onboarding read", async () => {
  for (const item of ["absent", "ambiguous", "api-error"] as const) {
    mode = item;
    denied(await portalSignIn(post(await credentials())));
    assert.ok(requests.length >= 1);
    assert.ok(requests.every((url) => url.pathname.endsWith("customer_portal_access")));
  }
});
test("onboarding source failure does not infer a dashboard or wizard state", async () => {
  mode = "onboarding-error";
  denied(await portalSignIn(post(await credentials())));
  assert.equal(requests.filter((url) => url.pathname.endsWith("customer_portal_access")).length, 1);
  assert.ok(requests.some((url) => url.pathname.endsWith("customer_portal_onboarding")));
});
test("unconfirmed email or anonymous identity never reaches customer data", async () => {
  mode = "active";
  for (const flags of [{ emailConfirmed: false }, { anonymousIdentity: true }]) {
    denied(await portalSignIn(post(await credentials(flags))));
    assert.equal(requests.length, 0);
  }
});
test("cross-origin POST and wrong password fail closed", async () => {
  mode = "active";
  const valid = await credentials();
  assert.equal((await portalSignIn(post(valid, "https://example.invalid"))).status, 403);
  denied(await portalSignIn(post({ ...valid, password: "wrong" })));
  assert.equal(requests.length, 0);
});

test("separately skipped onboarding routes to dashboard without claiming completion", async () => {
  mode = "skipped";
  const response = await portalSignIn(post(await credentials()));
  assert.equal(response.headers.get("location"), `${origin}/portal`);
  assert.equal(requests.length, 2);
});
