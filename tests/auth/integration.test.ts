import { NextRequest } from "next/server";

import { GET as callback } from "../../src/app/auth/callback/route";
import { POST as confirm } from "../../src/app/auth/confirm/route";
import { POST as logout } from "../../src/app/auth/logout/route";
import { POST as passwordUpdate } from "../../src/app/auth/password/route";
import { POST as recover } from "../../src/app/auth/recover/route";
import { POST as completeRecovery } from "../../src/app/auth/reset-password/complete/route";
import { POST as login } from "../../src/app/auth/sign-in/route";
import { activationSchema } from "../../src/lib/auth/forms";
import { assertInviteOnly } from "../../src/lib/auth/session";
import { createClient as browserClient } from "../../src/lib/supabase/client";
import { requestClient } from "../../src/lib/supabase/core";
import { proxy } from "../../src/proxy";
import { startAuthFixture } from "./fixture";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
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
const post = (path: string, fields: Record<string, string>, source = origin) =>
  new NextRequest(`${origin}${path}`, {
    method: "POST",
    headers: { origin: source, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields),
  });

test("valid invited password login issues private same-origin cookies", async () => {
  await control({ reset: true });
  const data = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  const response = await login(post("/auth/sign-in", { email: data.email, password: data.password }));
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), `${origin}/auth/select-organization`);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  assert.ok(response.cookies.getAll().some((cookie) => cookie.name.startsWith("gh-os-auth")));
});

test("existing confirmed password user without historical invitation can select only active memberships", async () => {
  await control({ reset: true });
  await control({ invited: false });
  const data = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  const response = await login(post("/auth/sign-in", { email: data.email, password: data.password }));
  assert.equal(response.headers.get("location"), `${origin}/auth/select-organization`);
  const cookie = response.cookies
    .getAll()
    .filter((c) => c.value)
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  await control({ noMemberships: true });
  const denied = await proxy(new NextRequest(`${origin}/workspace`, { headers: { cookie } }));
  assert.equal(denied.headers.get("location"), `${origin}/auth/pending`);
});

test("unconfirmed and anonymous identities cannot sign in even with active membership fixture", async () => {
  for (const flags of [{ emailConfirmed: false }, { anonymousIdentity: true }]) {
    await control({ reset: true });
    await control(flags);
    const data = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
    const response = await login(post("/auth/sign-in", { email: data.email, password: data.password }));
    assert.equal(response.headers.get("location"), `${origin}/login?status=invalid`);
    assert.equal(
      response.cookies.getAll().some((c) => Boolean(c.value)),
      false,
    );
  }
});

test("open registration and provider outage both fail closed", async () => {
  await control({ reset: true });
  await control({ disable_signup: false });
  await assert.rejects(assertInviteOnly);
  await control({ disable_signup: true, unavailable: true });
  await assert.rejects(assertInviteOnly);
  await control({ reset: true });
});

test("cross-origin POST, duplicate fields and malformed credentials are rejected", async () => {
  assert.equal((await login(post("/auth/sign-in", {}, "https://example.invalid"))).status, 403);
  assert.match(
    (await login(post("/auth/sign-in", { email: "invalid", password: "" }))).headers.get("location") ?? "",
    /status=invalid$/,
  );
  const request = post("/auth/sign-in", {});
  const duplicate = new NextRequest(request.url, { method: "POST", headers: request.headers, body: "email=a&email=b" });
  assert.match((await login(duplicate)).headers.get("location") ?? "", /status=invalid$/);
});

test("callback rejects redirect parameters and missing PKCE verifier", async () => {
  for (const query of [
    "?next=https://example.invalid",
    "?code=invalid&next=//example.invalid",
    "?code=invalid",
    "?code=a&code=b",
    "?access_token=invalid",
  ]) {
    const response = await callback(new NextRequest(`${origin}/auth/callback${query}`));
    assert.equal(response.headers.get("location"), `${origin}/login?status=invalid`);
    assert.equal(response.headers.get("referrer-policy"), "strict-origin");
  }
});

test("invitation verification is one-use and uses only invite OTP type", async () => {
  await control({ reset: true });
  const data = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  const value = randomBytes(24).toString("base64url");
  const wrong = await confirm(
    post("/auth/confirm", { token_hash: data.invite, type: "recovery", password: value, confirm: value }),
  );
  assert.equal(wrong.headers.get("location"), `${origin}/login?status=invalid`);
  const first = await confirm(
    post("/auth/confirm", { token_hash: data.invite, type: "invite", password: value, confirm: value }),
  );
  assert.equal(first.headers.get("location"), `${origin}/login?status=activated`);
  assert.equal(
    first.cookies.getAll().some((c) => Boolean(c.value)),
    false,
  );
  const second = await confirm(post("/auth/confirm", { token_hash: data.invite, password: value, confirm: value }));
  assert.match(second.headers.get("location") ?? "", /status=invalid$/);
});

test("server-side password validation requires length and matching confirmation", () => {
  assert.equal(activationSchema.safeParse({ password: "short", confirm: "short" }).success, false);
  assert.equal(activationSchema.safeParse({ password: "a".repeat(16), confirm: "b".repeat(16) }).success, false);
});

test("SSR cookie rotation reaches request store and reports anti-cache headers", async () => {
  await control({ reset: true });
  const data = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  const jar = new Map<string, string>();
  let noStore = false;
  const client = requestClient({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    setAll: (updates, headers) => {
      for (const cookie of updates) jar.set(cookie.name, cookie.value);
      noStore ||= !!headers["Cache-Control"]?.includes("no-store");
    },
  });
  assert.equal((await client.auth.signInWithPassword({ email: data.email, password: data.password })).error, null);
  assert.equal((await client.auth.refreshSession()).error, null);
  assert.ok([...jar.keys()].some((name) => name.startsWith("gh-os-auth")));
  assert.equal(noStore, true);
});

test("unclassified PKCE callback cannot issue an activation authorization", async () => {
  await control({ reset: true });
  const data = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  const encoded = `base64-${Buffer.from(JSON.stringify(data.codeVerifier)).toString("base64url")}`;
  const response = await callback(
    new NextRequest(`${origin}/auth/callback?code=${data.code}`, {
      headers: { cookie: `gh-os-auth-code-verifier=${encoded}` },
    }),
  );
  assert.equal(response.headers.get("location"), `${origin}/login?status=invalid`);
  assert.equal(response.cookies.getAll().length, 0);
});

test("missing Origin is denied and a password update without a session fails closed", async () => {
  await control({ reset: true });
  const missingOrigin = new NextRequest(`${origin}/auth/sign-in`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "email=nobody%40example.invalid",
  });
  assert.equal((await login(missingOrigin)).status, 403);
  const response = await passwordUpdate(post("/auth/password", { password: "a".repeat(16), confirm: "a".repeat(16) }));
  assert.match(response.headers.get("location") ?? "", /status=invalid$/);
});

test("oversized form is rejected even without a Content-Length header", async () => {
  await control({ reset: true });
  const response = await login(post("/auth/sign-in", { email: "x".repeat(17000) }));
  assert.match(response.headers.get("location") ?? "", /status=invalid$/);
});

test("invalid refresh token is denied and all auth cookie chunks are cleared, not preference cookies", async () => {
  await control({ reset: true });
  const response = await proxy(
    new NextRequest(`${origin}/auth/select-organization`, {
      headers: { cookie: "gh-os-auth.0=invalid; gh-os-auth.1=invalid; theme_mode=dark" },
    }),
  );
  assert.match(response.headers.get("location") ?? "", /status=session$/);
  assert.equal(response.cookies.get("gh-os-auth.0")?.value, "");
  assert.equal(response.cookies.get("gh-os-auth.1")?.value, "");
  assert.equal(response.cookies.get("theme_mode"), undefined);
});

test("provider outage during logout clears local session and reports unconfirmed revocation", async () => {
  await control({ reset: true });
  const data = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  const signedIn = await login(post("/auth/sign-in", { email: data.email, password: data.password }));
  const cookie = signedIn.cookies
    .getAll()
    .filter((c) => c.value)
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  await control({ unavailable: true });
  const template = post("/auth/logout", {});
  const request = new NextRequest(template.url, {
    method: "POST",
    headers: { ...Object.fromEntries(template.headers), cookie },
    body: "",
  });
  const response = await logout(request);
  assert.match(response.headers.get("location") ?? "", /status=logout_unconfirmed$/);
  assert.ok(response.cookies.getAll().every((c) => c.value === ""));
  await control({ reset: true });
});

test("browser client factory can run during SSR without window or browser storage", () => {
  assert.equal(typeof window, "undefined");
  const client = browserClient();
  assert.equal(typeof client.auth.signInWithPassword, "function");
});

test("recovery request uses a generic redirect for existing, absent and invalid addresses", async () => {
  await control({ reset: true });
  const data = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  for (const email of [data.email, "missing@example.invalid", "invalid"]) {
    const result = await recover(post("/auth/recover", { email, next: "https://example.invalid" }));
    assert.equal(result.status, 303);
    assert.equal(result.headers.get("location"), `${origin}/auth/forgot-password?sent=true`);
    assert.equal(result.cookies.getAll().length, 0);
  }
  const state = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  assert.equal(state.lastRecoveryRedirect, `${origin}/auth/reset-password`);
  await control({ unavailable: true });
  const failed = await recover(post("/auth/recover", { email: data.email }));
  assert.equal(failed.headers.get("location"), `${origin}/auth/forgot-password?sent=true`);
  await control({ reset: true });
});

test("only a one-use recovery token can change password; no recovery cookies issued", async () => {
  await control({ reset: true });
  const data = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  const password = randomBytes(24).toString("base64url");
  for (const token of [data.invite, randomBytes(32).toString("hex"), ""]) {
    const denied = await completeRecovery(
      post("/auth/reset-password/complete", { token_hash: token, password, confirm: password }),
    );
    assert.equal(denied.headers.get("location"), `${origin}/login?status=invalid`);
    assert.equal(
      denied.cookies.getAll().some((c) => !!c.value),
      false,
    );
  }
  const good = await completeRecovery(
    post("/auth/reset-password/complete", { token_hash: data.recovery, password, confirm: password }),
  );
  assert.equal(good.headers.get("location"), `${origin}/login?status=reset`);
  assert.equal(
    good.cookies.getAll().some((c) => !!c.value),
    false,
  );
  const again = await completeRecovery(
    post("/auth/reset-password/complete", { token_hash: data.recovery, password, confirm: password }),
  );
  assert.equal(again.headers.get("location"), `${origin}/login?status=invalid`);
});

test("recovery reset validates origin and matching password before consuming token", async () => {
  await control({ reset: true });
  const data = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  const invalid = await completeRecovery(
    post("/auth/reset-password/complete", {
      token_hash: data.recovery,
      password: "a".repeat(16),
      confirm: "b".repeat(16),
    }),
  );
  assert.equal(invalid.headers.get("location"), `${origin}/login?status=invalid`);
  assert.equal((await fetch(`${fixture.url}/_fixture`).then((r) => r.json())).recoveryUsed, false);
  assert.equal(
    (await completeRecovery(post("/auth/reset-password/complete", {}, "https://example.invalid"))).status,
    403,
  );
});
