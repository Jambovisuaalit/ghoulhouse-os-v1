import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:http";

// Protocol fixture only: NOT Supabase/GoTrue, not an application auth bypass.
// Credentials and signing material exist only in memory and are generated per run.
export type LocalDataHandler = (input: {
  url: URL;
  method: string;
  body: Record<string, unknown>;
  accept: string;
  userId: string;
  orgA: string;
  orgB: string;
}) => Promise<{ status: number; data: unknown; count?: number } | null>;
export async function startAuthFixture(dataHandler?: LocalDataHandler) {
  const signingMaterial = randomBytes(32);
  const email = `${randomUUID()}@example.invalid`;
  let password = randomBytes(24).toString("base64url");
  const recovery = randomBytes(32).toString("hex");
  let recoveryUsed = false;
  let lastRecoveryRedirect = "";
  let recoveryRequests = 0;
  const invite = randomBytes(32).toString("hex");
  const code = randomBytes(32).toString("hex");
  const codeVerifier = randomBytes(48).toString("base64url");
  const userId = randomUUID();
  const orgA = randomUUID();
  const orgB = randomUUID();
  const foreignOrg = randomUUID();
  let permissions: string[] = [];
  let suspendedA = false;
  let noMemberships = false;
  let dataUnavailable = false;
  let displayName = "Testikäyttäjä";
  let profileExists = true;
  let emptyWrites = false;
  let wrongSubject = false;
  let invited = true;
  let emailConfirmed = true;
  let anonymousIdentity = false;
  let disabled = true;
  let unavailable = false;
  let consumed = false;
  let revoked = false;
  let refreshCount = 0;
  let inviteExpired = false;
  let recoveryExpired = false;
  let passwordUpdateUnavailable = false;
  let logoutUnavailable = false;
  let reauthMismatch = false;
  let passwordLogins = 0;
  let passwordUpdates = 0;
  const subjects = new Map<string, string>();
  const issued = new Map<string, string>();
  const refreshes = new Map<string, string>();
  const rotatedAt = new Map<string, number>();
  const user = () => ({
    id: userId,
    aud: "authenticated",
    role: "authenticated",
    email,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    email_confirmed_at: emailConfirmed ? new Date().toISOString() : undefined,
    invited_at: invited ? new Date().toISOString() : undefined,
    is_anonymous: anonymousIdentity,
  });
  const session = (method: string) => {
    revoked = false;
    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        sub: userId,
        aud: "authenticated",
        role: "authenticated",
        exp: now + 3600,
        iat: now,
        session_id: randomUUID(),
        amr: [{ method, timestamp: now }],
      }),
    ).toString("base64url");
    const signature = createHmac("sha256", signingMaterial).update(`${header}.${payload}`).digest("base64url");
    const access = `${header}.${payload}.${signature}`;
    const refresh = randomBytes(32).toString("hex");
    issued.set(access, method);
    subjects.set(access, reauthMismatch && passwordLogins > 1 ? foreignOrg : userId);
    refreshes.set(refresh, method);
    return {
      access_token: access,
      refresh_token: refresh,
      token_type: "bearer",
      expires_in: 3600,
      expires_at: now + 3600,
      user: user(),
    };
  };
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    response.setHeader("Content-Type", "application/json");
    const send = (status: number, body: unknown) => {
      response.writeHead(status);
      response.end(JSON.stringify(body));
    };
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    let body: Record<string, unknown> = {};
    try {
      body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
    } catch {
      send(400, {});
      return;
    }
    if (url.pathname === "/_fixture") {
      send(200, {
        email,
        password,
        recovery,
        recoveryUsed,
        recoveryRequests,
        lastRecoveryRedirect,
        invite,
        code,
        codeVerifier,
        refreshCount,
        orgA,
        orgB,
        foreignOrg,
        userId,
        displayName,
        consumed,
        passwordLogins,
        passwordUpdates,
      });
      return;
    }
    if (url.pathname === "/_control") {
      if (typeof body.inviteExpired === "boolean") inviteExpired = body.inviteExpired;
      if (typeof body.recoveryExpired === "boolean") recoveryExpired = body.recoveryExpired;
      if (typeof body.passwordUpdateUnavailable === "boolean")
        passwordUpdateUnavailable = body.passwordUpdateUnavailable;
      if (typeof body.logoutUnavailable === "boolean") logoutUnavailable = body.logoutUnavailable;
      if (typeof body.reauthMismatch === "boolean") reauthMismatch = body.reauthMismatch;
      if (Array.isArray(body.permissions))
        permissions = body.permissions.filter((p): p is string => typeof p === "string");
      if (typeof body.wrongSubject === "boolean") wrongSubject = body.wrongSubject;
      if (typeof body.suspendedA === "boolean") suspendedA = body.suspendedA;
      if (typeof body.noMemberships === "boolean") noMemberships = body.noMemberships;
      if (typeof body.dataUnavailable === "boolean") dataUnavailable = body.dataUnavailable;
      if (typeof body.profileExists === "boolean") profileExists = body.profileExists;
      if (typeof body.emptyWrites === "boolean") emptyWrites = body.emptyWrites;
      if (typeof body.invited === "boolean") invited = body.invited;
      if (typeof body.emailConfirmed === "boolean") emailConfirmed = body.emailConfirmed;
      if (typeof body.anonymousIdentity === "boolean") anonymousIdentity = body.anonymousIdentity;
      if (typeof body.disable_signup === "boolean") disabled = body.disable_signup;
      if (typeof body.unavailable === "boolean") unavailable = body.unavailable;
      if (typeof body.revoked === "boolean") revoked = body.revoked;
      if (body.reset === true) {
        permissions = [];
        inviteExpired = false;
        recoveryExpired = false;
        passwordUpdateUnavailable = false;
        logoutUnavailable = false;
        reauthMismatch = false;
        passwordLogins = 0;
        passwordUpdates = 0;
        subjects.clear();
        suspendedA = false;
        noMemberships = false;
        dataUnavailable = false;
        displayName = "Testikäyttäjä";
        profileExists = true;
        emptyWrites = false;
        wrongSubject = false;
        invited = true;
        emailConfirmed = true;
        anonymousIdentity = false;
        disabled = true;
        unavailable = false;
        consumed = false;
        recoveryUsed = false;
        recoveryRequests = 0;
        lastRecoveryRedirect = "";
        revoked = false;
        refreshCount = 0;
        issued.clear();
        refreshes.clear();
        rotatedAt.clear();
      }
      send(200, {});
      return;
    }
    if (unavailable) {
      send(503, { msg: "Unavailable" });
      return;
    }
    if (url.pathname === "/auth/v1/settings") {
      send(200, { disable_signup: disabled, external: { email: true, anonymous_users: false } });
      return;
    }
    if (url.pathname === "/auth/v1/signup") {
      send(422, { code: "signup_disabled", msg: "Signups not allowed" });
      return;
    }
    if (url.pathname === "/auth/v1/token") {
      if (
        url.searchParams.get("grant_type") === "pkce" &&
        body.auth_code === code &&
        body.code_verifier === codeVerifier &&
        !consumed
      ) {
        consumed = true;
        send(200, session("otp"));
        return;
      }
      if (url.searchParams.get("grant_type") === "password" && body.email === email && body.password === password) {
        passwordLogins++;
        send(200, session("password"));
        return;
      }
      if (
        url.searchParams.get("grant_type") === "refresh_token" &&
        typeof body.refresh_token === "string" &&
        refreshes.has(body.refresh_token) &&
        (!rotatedAt.has(body.refresh_token) || Date.now() - (rotatedAt.get(body.refresh_token) ?? 0) < 10000) &&
        !revoked
      ) {
        const method = refreshes.get(body.refresh_token) ?? "otp";
        // Model short reuse tolerance for parallel SSR/prefetch requests. A fixture
        // that consumes immediately produces false logout races not matching GoTrue.
        if (!rotatedAt.has(body.refresh_token)) rotatedAt.set(body.refresh_token, Date.now());
        refreshCount++;
        send(200, session(method));
        return;
      }
      send(400, { code: "invalid_grant", msg: "Invalid credentials" });
      return;
    }
    if (url.pathname === "/auth/v1/recover") {
      recoveryRequests++;
      lastRecoveryRedirect = url.searchParams.get("redirect_to") ?? "";
      if (body.email !== email) {
        send(400, { msg: "Not found" });
        return;
      }
      send(200, {});
      return;
    }
    if (url.pathname === "/auth/v1/verify") {
      if (body.type === "recovery" && body.token_hash === recovery && !recoveryUsed && !recoveryExpired) {
        recoveryUsed = true;
        send(200, session("otp"));
        return;
      }
      if (body.type === "invite" && body.token_hash === invite && !consumed && !inviteExpired) {
        consumed = true;
        send(200, session("otp"));
        return;
      }
      send(403, { code: "otp_expired", msg: "Expired" });
      return;
    }
    const token = request.headers.authorization?.replace(/^Bearer /, "");
    if (!token || !issued.has(token) || revoked) {
      send(401, { code: "bad_jwt", msg: "Invalid session" });
      return;
    }
    // Real SDK HTTP requests hit this synthetic protocol fixture, never a remote project.
    if (url.pathname.startsWith("/rest/v1/")) {
      if (dataHandler) {
        const result = await dataHandler({
          url,
          method: request.method ?? "GET",
          body,
          accept: request.headers.accept ?? "",
          userId,
          orgA,
          orgB,
        });
        if (result) {
          if (result.count !== undefined)
            response.setHeader("content-range", `0-${Math.max(result.count - 1, 0)}/${result.count}`);
          send(result.status, result.data);
          return;
        }
      }
      if (dataUnavailable) {
        send(503, { message: "Unavailable" });
        return;
      }
      if (url.pathname === "/rest/v1/rpc/gh_has_permission" && request.method === "POST") {
        send(
          200,
          !noMemberships &&
            ((body.p_org === orgA && !suspendedA) || body.p_org === orgB) &&
            typeof body.p_permission === "string" &&
            permissions.includes(body.p_permission),
        );
        return;
      }
      if (url.pathname === "/rest/v1/memberships" && request.method === "GET") {
        if (
          url.searchParams.get("profile_id") !== `eq.${userId}` ||
          url.searchParams.get("status") !== "eq.active" ||
          url.searchParams.get("organizations.active") !== "eq.true"
        ) {
          send(403, { message: "Caller filters required" });
          return;
        }
        const rows = noMemberships
          ? []
          : [
              ...(!suspendedA
                ? [
                    {
                      organization_id: orgA,
                      profile_id: userId,
                      status: "active",
                      organizations: { id: orgA, name: "Testiorganisaatio A", active: true },
                    },
                  ]
                : []),
              {
                organization_id: orgB,
                profile_id: userId,
                status: "active",
                organizations: { id: orgB, name: "Testiorganisaatio B", active: true },
              },
            ];
        send(200, wrongSubject ? rows.map((row) => ({ ...row, profile_id: foreignOrg })) : rows);
        return;
      }
      if (url.pathname === "/rest/v1/profiles") {
        if (url.searchParams.get("id") !== `eq.${userId}`) {
          send(403, { message: "Wrong subject" });
          return;
        }
        if (request.method === "PATCH") {
          if (Object.keys(body).length !== 1 || typeof body.display_name !== "string" || !profileExists) {
            send(400, {});
            return;
          }
          if (emptyWrites) {
            send(200, null);
            return;
          }
          displayName = body.display_name;
        }
        send(200, profileExists ? { id: userId, display_name: displayName } : null);
        return;
      }
      send(404, {});
      return;
    }
    if (url.pathname === "/auth/v1/user" && request.method === "GET") {
      send(200, { ...user(), id: subjects.get(token) ?? userId });
      return;
    }
    if (url.pathname === "/auth/v1/user" && request.method === "PUT" && typeof body.password === "string") {
      if (passwordUpdateUnavailable) {
        send(503, { msg: "Synthetic unavailable" });
        return;
      }
      if (body.current_password !== undefined && body.current_password !== password) {
        send(400, { msg: "Synthetic current password mismatch" });
        return;
      }
      passwordUpdates++;
      password = body.password;
      send(200, user());
      return;
    }
    if (url.pathname === "/auth/v1/logout") {
      if (logoutUnavailable) {
        send(503, { msg: "Synthetic unavailable" });
        return;
      }
      revoked = true;
      refreshes.clear();
      send(204, null);
      return;
    }
    send(404, {});
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Fixture failed");
  return {
    url: `http://127.0.0.1:${address.port}`,
    key: `sb_publishable_${randomBytes(24).toString("base64url")}`,
    stop: () => new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  };
}
