import { salesAgentRequest } from "../../src/lib/sales-agent/gateway";
import assert from "node:assert/strict";
import test from "node:test";

const org = "20000000-0000-4000-8000-000000000001";
const profile = "10000000-0000-4000-8000-000000000001";
const env = {
  VERCEL_ENV: "preview",
  GH_OS_SALES_AGENT_PREVIEW_ENABLED: "true",
  GH_OS_SALES_AGENT_TEST_SUPABASE_URL: "https://syntheticfixture.supabase.co",
  GH_OS_SALES_AGENT_TEST_PUBLISHABLE_KEY: "sb_publishable_fixture",
  NEXT_PUBLIC_SUPABASE_URL: "https://appfixture.supabase.co",
  GH_OS_SALES_AGENT_PRODUCTION_SUPABASE_URL: "https://productionfixture.supabase.co",
};
const token = "Bearer synthetic.test.token";
const queue = { action: "queue", organizationId: org, limit: 3 };
function req(command: unknown = queue, bearer: string | null = token) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (bearer) headers.authorization = bearer;
  return new Request("https://preview.example.invalid/api/sales-agent", {
    method: "POST",
    headers,
    body: JSON.stringify(command),
  });
}
function simulator(
  rpcStatus = 200,
  rpcData: unknown = [],
  options: { anonymous?: boolean; signup?: boolean; invalidIdentity?: boolean } = {},
) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const transport: typeof fetch = async (input, init) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.endsWith("/settings"))
      return Response.json({ disable_signup: !options.signup, external: { anonymous_users: false } });
    if (url.endsWith("/user"))
      return Response.json(
        {
          id: profile,
          email: "fixture@example.invalid",
          email_confirmed_at: "2026-01-01",
          role: "authenticated",
          is_anonymous: !!options.anonymous,
        },
        { status: options.invalidIdentity ? 401 : 200 },
      );
    return Response.json(rpcData, { status: rpcStatus });
  };
  return { calls, transport };
}

test("production, disabled, same-project, live-project and invalid key fail closed, zero network calls", async () => {
  const { calls, transport } = simulator();
  for (const patch of [
    { VERCEL_ENV: "production" },
    { GH_OS_SALES_AGENT_PREVIEW_ENABLED: "false" },
    { GH_OS_SALES_AGENT_TEST_SUPABASE_URL: env.NEXT_PUBLIC_SUPABASE_URL },
    { GH_OS_SALES_AGENT_TEST_SUPABASE_URL: "https://productionfixture.supabase.co" },
    { GH_OS_SALES_AGENT_TEST_PUBLISHABLE_KEY: "sb_secret_fixture" },
    { GH_OS_SALES_AGENT_PRODUCTION_SUPABASE_URL: "" },
    { GH_OS_SALES_AGENT_TEST_SUPABASE_URL: "https://example.invalid" },
  ])
    assert.equal((await salesAgentRequest(req(), { ...env, ...patch }, transport)).status, 404);
  assert.equal(calls.length, 0);
});

test("no bearer, invalid JWT and cookie-only request return 401 before network", async () => {
  const { calls, transport } = simulator();
  for (const bearer of [null, "Bearer invalid", "Basic nope"]) {
    assert.equal((await salesAgentRequest(req(queue, bearer), env, transport)).status, 401);
  }
  assert.equal(calls.length, 0);
});

test("rejects unknown operation, recipient field, arbitrary RPC, oversize and invalid limit before network", async () => {
  const { calls, transport } = simulator();
  for (const command of [
    { ...queue, action: "send" },
    { ...queue, recipient: "x@example.invalid" },
    { ...queue, rpc: "record_call_outcome" },
    { ...queue, limit: 51 },
    { ...queue, organizationId: "x" },
    { ...queue, extra: "x".repeat(16500) },
  ])
    assert.equal((await salesAgentRequest(req(command), env, transport)).status, 400);
  assert.equal(calls.length, 0);
});

test("signup enabled, anonymous and invalid identity cannot reach RPC", async () => {
  for (const options of [{ signup: true }, { anonymous: true }, { invalidIdentity: true }]) {
    const { calls, transport } = simulator(200, [], options);
    const res = await salesAgentRequest(req(), env, transport);
    assert.ok([401, 503].includes(res.status));
    assert.ok(calls.every((c) => !c.url.includes("/rpc/")));
  }
});

test("verified request passes only original bearer and fixed queue arguments; no caching/redirect", async () => {
  const { calls, transport } = simulator();
  const res = await salesAgentRequest(req(), env, transport);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control") ?? "", /no-store/);
  assert.equal(calls.length, 3);
  assert.equal(calls[2]?.url, env.GH_OS_SALES_AGENT_TEST_SUPABASE_URL + "/rest/v1/rpc/gh_agent_queue");
  assert.deepEqual(JSON.parse(String(calls[2]?.init?.body)), { p_org: org, p_limit: 3 });
  for (const { init } of calls) {
    assert.equal(new Headers(init?.headers).get("authorization"), token);
    assert.equal(new Headers(init?.headers).get("apikey"), env.GH_OS_SALES_AGENT_TEST_PUBLISHABLE_KEY);
    assert.equal(init?.cache, "no-store");
    assert.equal(init?.redirect, "error");
  }
});

test("database denies foreign tenant, idempotency conflict and failures without leaking details", async () => {
  for (const [status, code, expected] of [
    [403, "42501", 403],
    [409, "23505", 409],
    [500, "XX000", 503],
  ] as const) {
    const { transport } = simulator(status, { code, message: "private database details" });
    const res = await salesAgentRequest(req(), env, transport);
    assert.equal(res.status, expected);
    assert.doesNotMatch(await res.text(), /private database details/);
  }
});

test("catalog and preparation have explicit mappings; unexpected response is denied", async () => {
  const { calls, transport } = simulator();
  const catalog = await salesAgentRequest(req({ action: "catalog", organizationId: org }), env, transport);
  assert.equal(catalog.status, 503);
  assert.ok(calls[2]?.url.endsWith("/gh_agent_catalog"));
  const prep = {
    action: "prepare",
    organizationId: org,
    companyId: profile,
    requestId: org,
    revision: 1,
    source: "https://example.invalid/source",
    finding: "Synthetic evidence",
    nextAction: "Internal review",
  };
  const out = await salesAgentRequest(req(prep), env, transport);
  assert.equal(out.status, 503);
  assert.ok(calls[5]?.url.endsWith("/gh_agent_prepare"));
  assert.deepEqual(JSON.parse(String(calls[5]?.init?.body)), {
    p_org: org,
    p_company: profile,
    p_request: org,
    p_revision: 1,
    p_source: prep.source,
    p_finding: prep.finding,
    p_next_action: prep.nextAction,
  });
});
