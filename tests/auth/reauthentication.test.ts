import { NextRequest, NextResponse } from "next/server";

import { POST as change } from "../../src/app/auth/change-password/complete/route";
import { POST as activate } from "../../src/app/auth/password/route";
import { POST as reset } from "../../src/app/auth/reset-password/complete/route";
import { privateResponse } from "../../src/lib/auth/http";
import { requestClient } from "../../src/lib/supabase/core";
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
const state = () => fetch(`${fixture.url}/_fixture`).then((r) => r.json());
const secret = () => randomBytes(24).toString("base64url");
function post(path: string, fields: Record<string, string>, cookie = "", source = origin) {
  return new NextRequest(origin + path, {
    method: "POST",
    headers: { Origin: source, "Content-Type": "application/x-www-form-urlencoded", cookie },
    body: new URLSearchParams(fields),
  });
}
function status(response: Response) {
  return new URL(response.headers.get("location") ?? origin).searchParams.get("status");
}
async function signin() {
  await control({ reset: true });
  const account = await state();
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
  return { account, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") };
}
test("normal authenticated session alone never authorizes invitation or recovery password change", async () => {
  const { cookie } = await signin();
  const value = secret();
  for (const [handler, path] of [
    [activate, "/auth/password"],
    [reset, "/auth/reset-password/complete"],
  ] as const) {
    assert.equal(status(await handler(post(path, { password: value, confirm: value }, cookie))), "invalid");
  }
  assert.equal((await state()).passwordUpdates, 0);
});
test("invite and recovery purpose cannot be interchanged, wrong type does not consume authorization", async () => {
  await control({ reset: true });
  const a = await state();
  const value = secret();
  assert.equal(
    status(await activate(post("/auth/password", { token_hash: a.recovery, password: value, confirm: value }))),
    "invalid",
  );
  assert.equal(
    status(
      await reset(post("/auth/reset-password/complete", { token_hash: a.invite, password: value, confirm: value })),
    ),
    "invalid",
  );
  assert.equal(
    status(
      await activate(
        post("/auth/password", { token_hash: a.invite, type: "recovery", password: value, confirm: value }),
      ),
    ),
    "invalid",
  );
  assert.equal((await state()).consumed, false);
  assert.equal((await state()).recoveryUsed, false);
});
test("expired invite and recovery authorizations fail closed", async () => {
  await control({ reset: true });
  await control({ inviteExpired: true, recoveryExpired: true });
  const a = await state();
  const value = secret();
  assert.equal(
    status(await activate(post("/auth/password", { token_hash: a.invite, password: value, confirm: value }))),
    "invalid",
  );
  assert.equal(
    status(
      await reset(post("/auth/reset-password/complete", { token_hash: a.recovery, password: value, confirm: value })),
    ),
    "invalid",
  );
  assert.equal((await state()).passwordUpdates, 0);
});
test("invite final POST consumes once and exposes no intermediate browser session", async () => {
  await control({ reset: true });
  const a = await state();
  const value = secret();
  const fields = { token_hash: a.invite, password: value, confirm: value };
  const good = await activate(post("/auth/password", fields));
  assert.equal(status(good), "activated");
  assert.equal(
    good.cookies.getAll().some((c) => Boolean(c.value)),
    false,
  );
  assert.equal(status(await activate(post("/auth/password", fields))), "invalid");
  assert.equal((await state()).passwordUpdates, 1);
});
test("invalid password and CSRF never consume an invite", async () => {
  await control({ reset: true });
  const a = await state();
  const value = secret();
  assert.equal(
    (
      await activate(
        post(
          "/auth/password",
          { token_hash: a.invite, password: value, confirm: value },
          "",
          "https://example.invalid",
        ),
      )
    ).status,
    403,
  );
  assert.equal(
    status(await activate(post("/auth/password", { token_hash: a.invite, password: "short", confirm: "short" }))),
    "invalid",
  );
  assert.equal((await state()).consumed, false);
});
test("ordinary change requires caller identity and exact current password, not submitted email", async () => {
  const { account, cookie } = await signin();
  const value = secret();
  const fields = { password: value, confirm: value, current_password: secret(), email: account.email };
  assert.equal(status(await change(post("/auth/change-password/complete", fields, cookie))), "unconfirmed");
  assert.equal((await state()).passwordUpdates, 0);
  const noCookie = await change(
    post("/auth/change-password/complete", { ...fields, current_password: account.password }),
  );
  assert.equal(status(noCookie), "unconfirmed");
  assert.equal((await state()).passwordUpdates, 0);
});
test("ordinary change succeeds only after same-subject reauthentication and old-password replay fails", async () => {
  const { account, cookie } = await signin();
  const value = secret();
  const fields = { password: value, confirm: value, current_password: account.password };
  const good = await change(post("/auth/change-password/complete", fields, cookie));
  assert.equal(status(good), "password_changed");
  assert.equal(
    good.cookies.getAll().some((c) => Boolean(c.value)),
    false,
  );
  assert.ok((await state()).passwordLogins >= 2);
  assert.equal((await state()).passwordUpdates, 1);
  assert.equal(status(await change(post("/auth/change-password/complete", fields, cookie))), "unconfirmed");
  assert.equal((await state()).passwordUpdates, 1);
});
test("different reauthenticated identity cannot change caller password", async () => {
  const { account, cookie } = await signin();
  await control({ reauthMismatch: true });
  const value = secret();
  assert.equal(
    status(
      await change(
        post(
          "/auth/change-password/complete",
          { password: value, confirm: value, current_password: account.password },
          cookie,
        ),
      ),
    ),
    "unconfirmed",
  );
  assert.equal((await state()).passwordUpdates, 0);
});
test("ordinary change rejects cross-site, duplicate fields, mismatch and no-op password", async () => {
  const { account, cookie } = await signin();
  const value = secret();
  assert.equal(
    (
      await change(
        post(
          "/auth/change-password/complete",
          { password: value, confirm: value, current_password: account.password },
          cookie,
          "https://example.invalid",
        ),
      )
    ).status,
    403,
  );
  for (const fields of [
    { password: value, confirm: secret(), current_password: account.password },
    { password: account.password, confirm: account.password, current_password: account.password },
  ])
    assert.equal(status(await change(post("/auth/change-password/complete", fields, cookie))), "unconfirmed");
  const dup = new NextRequest(origin + "/auth/change-password/complete", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/x-www-form-urlencoded", cookie },
    body: "current_password=a&current_password=b",
  });
  assert.equal(status(await change(dup)), "unconfirmed");
  assert.equal((await state()).passwordUpdates, 0);
});
test("provider password-write failure and revoked session never claim success", async () => {
  const { account, cookie } = await signin();
  const value = secret();
  await control({ passwordUpdateUnavailable: true });
  assert.equal(
    status(
      await change(
        post(
          "/auth/change-password/complete",
          { password: value, confirm: value, current_password: account.password },
          cookie,
        ),
      ),
    ),
    "unconfirmed",
  );
  assert.equal((await state()).passwordUpdates, 0);
  await control({ passwordUpdateUnavailable: false, revoked: true });
  assert.equal(
    status(
      await change(
        post(
          "/auth/change-password/complete",
          { password: value, confirm: value, current_password: account.password },
          cookie,
        ),
      ),
    ),
    "unconfirmed",
  );
});
test("post-mutation revocation failure is explicitly unconfirmed and does not return auth cookies", async () => {
  const { account, cookie } = await signin();
  await control({ logoutUnavailable: true });
  const value = secret();
  const response = await change(
    post(
      "/auth/change-password/complete",
      { password: value, confirm: value, current_password: account.password },
      cookie,
    ),
  );
  assert.equal(status(response), "password_change_unconfirmed");
  assert.equal(
    response.cookies.getAll().some((c) => Boolean(c.value)),
    false,
  );
  assert.equal((await state()).passwordUpdates, 1);
});
test("enforced CSP baseline forbids objects, framing, base replacement and cross-origin forms", () => {
  const headers = privateResponse(new NextResponse()).headers;
  assert.equal(
    headers.get("content-security-policy"),
    "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
  );
  assert.match(headers.get("cache-control") ?? "", /no-store/);
  assert.equal(headers.get("x-content-type-options"), "nosniff");
});

test("existing confirmed account can recover without an historical invitation but cannot activate as an invite", async () => {
  await control({ reset: true });
  await control({ invited: false });
  const a = await state();
  const value = secret();
  assert.equal(
    status(
      await activate(
        post("/auth/password", {
          token_hash: a.invite,
          password: value,
          confirm: value,
        }),
      ),
    ),
    "invalid",
  );
  assert.equal((await state()).passwordUpdates, 0);
  assert.equal(
    status(
      await reset(
        post("/auth/reset-password/complete", {
          token_hash: a.recovery,
          password: value,
          confirm: value,
        }),
      ),
    ),
    "reset",
  );
  assert.equal((await state()).passwordUpdates, 1);
});

test("existing confirmed account normal change still requires current password and same identity", async () => {
  const { account, cookie } = await signin();
  await control({ invited: false });
  const value = secret();
  assert.equal(
    status(
      await change(
        post(
          "/auth/change-password/complete",
          {
            password: value,
            confirm: value,
            current_password: secret(),
          },
          cookie,
        ),
      ),
    ),
    "unconfirmed",
  );
  assert.equal((await state()).passwordUpdates, 0);
  assert.equal(
    status(
      await change(
        post(
          "/auth/change-password/complete",
          {
            password: value,
            confirm: value,
            current_password: account.password,
          },
          cookie,
        ),
      ),
    ),
    "password_changed",
  );
});
