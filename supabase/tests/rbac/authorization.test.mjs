import { AuthorizationDenied, requirePermission } from "../../../src/lib/auth/authorization.ts";
import assert from "node:assert/strict";
import test from "node:test";

const userId = "11111111-1111-4111-8111-111111111111";
const org = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
function client({ user = { id: userId }, authError = null, data = true, rpcError = null } = {}) {
  let calls = 0;
  return {
    auth: {
      async getUser() {
        return { data: { user }, error: authError };
      },
    },
    async rpc(name, args) {
      calls++;
      assert.equal(name, "gh_has_permission");
      assert.deepEqual(args, { p_org: org, p_permission: "finance.read" });
      return { data, error: rpcError };
    },
    count: () => calls,
  };
}
test("verified caller and explicit DB permission", async () => {
  assert.deepEqual(await requirePermission(client(), org, "finance.read"), { userId, organizationId: org });
});
for (const [name, params] of [
  ["missing user", { user: null }],
  ["anonymous user", { user: { id: userId, is_anonymous: true } }],
  ["auth error", { authError: new Error("private") }],
  ["invalid identity", { user: { id: "fake" } }],
  ["DB denies", { data: false }],
  ["DB null", { data: null }],
  ["wrong type", { data: "true" }],
  ["DB error", { rpcError: new Error("private") }],
]) {
  test(name, async () => {
    await assert.rejects(requirePermission(client(params), org, "finance.read"), AuthorizationDenied);
  });
}
test("invalid org and unknown permission never call RPC", async () => {
  const c = client();
  await assert.rejects(requirePermission(c, "invalid", "finance.read"), AuthorizationDenied);
  await assert.rejects(requirePermission(c, org, "finance.delete"), AuthorizationDenied);
  assert.equal(c.count(), 0);
});
test("auth unavailable denies without RPC", async () => {
  const c = client();
  c.auth.getUser = async () => {
    throw new Error("unavailable");
  };
  await assert.rejects(requirePermission(c, org, "finance.read"), AuthorizationDenied);
  assert.equal(c.count(), 0);
});
test("RPC unavailable denies", async () => {
  const c = client();
  c.rpc = async () => {
    throw new Error("unavailable");
  };
  await assert.rejects(requirePermission(c, org, "finance.read"), AuthorizationDenied);
});
