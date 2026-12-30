import { z } from "zod";

// The pilot has no production mode. The agent's explicit test project is never
// inherited from the ordinary application's Supabase configuration.
type Environment = Record<string, string | undefined>;
type Fetch = typeof fetch;

function previewConfig(env: Environment) {
  if (env.VERCEL_ENV !== "preview" || env.GH_OS_SALES_AGENT_PREVIEW_ENABLED !== "true") return null;
  try {
    const url = new URL(env.GH_OS_SALES_AGENT_TEST_SUPABASE_URL ?? "");
    const key = env.GH_OS_SALES_AGENT_TEST_PUBLISHABLE_KEY ?? "";
    const appUrl = new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    const productionUrl = new URL(env.GH_OS_SALES_AGENT_PRODUCTION_SUPABASE_URL ?? "");
    if (
      url.protocol !== "https:" ||
      !/^[a-z0-9]+\.supabase\.co$/.test(url.hostname) ||
      productionUrl.protocol !== "https:" ||
      !/^[a-z0-9]+\.supabase\.co$/.test(productionUrl.hostname) ||
      url.hostname === productionUrl.hostname ||
      url.hostname === appUrl.hostname ||
      url.pathname !== "/" ||
      url.port ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)
    )
      return null;
    return { origin: url.origin, key };
  } catch {
    return null;
  }
}

const uuid = z.uuid();
const body = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("queue"),
    organizationId: uuid,
    limit: z.number().int().min(1).max(50).default(20),
  }),
  z.strictObject({ action: z.literal("catalog"), organizationId: uuid }),
  z.strictObject({
    action: z.literal("prepare"),
    organizationId: uuid,
    companyId: uuid,
    requestId: uuid,
    revision: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    source: z
      .url()
      .max(2000)
      .refine((value) => {
        const url = new URL(value);
        return url.protocol === "https:" && !url.username && !url.password;
      }),
    finding: z.string().trim().min(1).max(2000),
    nextAction: z.string().trim().min(1).max(500),
  }),
]);

function response(status: number, data: unknown) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}

async function parseBody(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") throw new Error("type");
  const declared = request.headers.get("content-length");
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > 16384)) throw new Error("size");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("body");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16384) throw new Error("size");
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return body.parse(JSON.parse(text));
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

const settingsSchema = z.object({
  disable_signup: z.literal(true),
  external: z.object({ anonymous_users: z.literal(false) }),
});
const userSchema = z.object({
  id: uuid,
  email: z.string().min(1),
  email_confirmed_at: z.string().min(1),
  is_anonymous: z.literal(false).optional(),
  role: z.literal("authenticated"),
});

const outputs = {
  queue: z
    .array(
      z.object({
        company_id: uuid,
        prospect_id: uuid,
        name: z.string(),
        municipality: z.string(),
        business_id: z.string(),
        next_action: z.string(),
        approval_revision: z.number().int().positive(),
      }),
    )
    .max(50),
  catalog: z
    .array(
      z.object({
        catalog_id: uuid,
        version: z.number().int(),
        terms: z.string(),
        product_code: z.literal("GROWTH_PILOT_3KK"),
        name: z.string(),
        description: z.string(),
        unit: z.string(),
        net_cents: z.number().int(),
        tax_basis_points: z.number().int(),
      }),
    )
    .length(1),
  prepare: z
    .array(
      z.object({
        research_id: uuid,
        source_url: z.string(),
        finding: z.string(),
        next_action: z.string(),
      }),
    )
    .length(1),
};

// One explicit bearer-token endpoint; no cookie fallback, admin key, generic
// RPC dispatch, service-role client, outbound channel or autonomous trigger.
// Auth validates the token; PostgREST receives the SAME token and enforces
// database mandate/RBAC/RLS independently, including direct RPC calls.
export async function salesAgentRequest(request: Request, env: Environment = process.env, transport: Fetch = fetch) {
  const config = previewConfig(env);
  if (!config) return response(404, { error: "not_found" });
  if (request.method !== "POST") return response(405, { error: "method_not_allowed" });
  const auth = request.headers.get("authorization");
  if (!auth || auth.length > 8192 || !/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(auth)) {
    return response(401, { error: "unauthenticated" });
  }

  let command: z.infer<typeof body>;
  try {
    command = await parseBody(request);
  } catch {
    return response(400, { error: "invalid_request" });
  }

  const call = (path: string, init?: RequestInit) =>
    transport(config.origin + path, {
      ...init,
      headers: { apikey: config.key, authorization: auth, "content-type": "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
  try {
    const settings = await call("/auth/v1/settings");
    if (!settings.ok || !settingsSchema.safeParse(await settings.json()).success) {
      return response(503, { error: "auth_unavailable" });
    }
    const identity = await call("/auth/v1/user");
    if (!identity.ok || !userSchema.safeParse(await identity.json()).success) {
      return response(401, { error: "unauthenticated" });
    }

    // Only the explicit, bounded action selects a fixed RPC and parameter list.
    const args = { p_org: command.organizationId };
    let plan: { rpc: string; params: Record<string, unknown> };
    if (command.action === "queue") {
      plan = { rpc: "gh_agent_queue", params: { ...args, p_limit: command.limit } };
    } else if (command.action === "catalog") {
      plan = { rpc: "gh_agent_catalog", params: args };
    } else {
      plan = {
        rpc: "gh_agent_prepare",
        params: {
          ...args,
          p_company: command.companyId,
          p_request: command.requestId,
          p_revision: command.revision,
          p_source: command.source,
          p_finding: command.finding,
          p_next_action: command.nextAction,
        },
      };
    }
    const result = await call("/rest/v1/rpc/" + plan.rpc, { method: "POST", body: JSON.stringify(plan.params) });
    if (!result.ok) {
      // Ignore provider error strings and never expose database/internal details.
      const error = z.object({ code: z.string() }).safeParse(await result.json().catch(() => null));
      const code = error.success ? error.data.code : "";
      if (code === "42501" || result.status === 401 || result.status === 403) return response(403, { error: "denied" });
      if (code === "23505" || code === "40001") return response(409, { error: "conflict" });
      if (code === "22023") return response(400, { error: "invalid_request" });
      return response(503, { error: "unavailable" });
    }
    const data = outputs[command.action].safeParse(await result.json());
    if (!data.success) return response(503, { error: "unavailable" });
    return response(200, { data: data.data });
  } catch {
    return response(503, { error: "unavailable" });
  }
}
