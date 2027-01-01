import { helsinkiDay, helsinkiWorkWindow } from "../../src/lib/dashboard/role-home";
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
  let directoryData = false;
  let directoryUnavailable = false;
  const directoryPeer = randomUUID();
  const directoryPeer2 = randomUUID();
  const directorySuspended = randomUUID();
  const directoryForeign = randomUUID();
  let roleHomeData = false;
  let contentData = false;
  let researchData = false;
  let researchForeignData = false;
  const researchId = randomUUID();
  const otherResearchId = randomUUID();
  const otherResearchOwner = randomUUID();
  let researchDraft: Record<string, unknown> = {};
  const contentCompany = randomUUID();
  const contentRecords = new Map<string, Record<string, unknown>>();
  const personalWork = new Map<string, Record<string, unknown>>();
  let roleHomeForeignData = false;
  let roleHomeUnavailable = false;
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
        contentCompany,
        directoryPeer,
        directoryPeer2,
        directorySuspended,
        directoryForeign,
        researchId,
        otherResearchId,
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
      if (typeof body.directoryData === "boolean") directoryData = body.directoryData;
      if (typeof body.directoryUnavailable === "boolean") directoryUnavailable = body.directoryUnavailable;
      if (typeof body.roleHomeData === "boolean") roleHomeData = body.roleHomeData;
      if (typeof body.contentData === "boolean") contentData = body.contentData;
      if (typeof body.researchData === "boolean") researchData = body.researchData;
      if (typeof body.researchForeignData === "boolean") researchForeignData = body.researchForeignData;
      if (typeof body.roleHomeForeignData === "boolean") roleHomeForeignData = body.roleHomeForeignData;
      if (typeof body.roleHomeUnavailable === "boolean") roleHomeUnavailable = body.roleHomeUnavailable;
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
        directoryData = false;
        directoryUnavailable = false;
        roleHomeData = false;
        contentData = false;
        researchData = false;
        researchForeignData = false;
        researchDraft = {};
        contentRecords.clear();
        personalWork.clear();
        roleHomeForeignData = false;
        roleHomeUnavailable = false;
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
      if (url.pathname === "/rest/v1/rpc/gh_finance_overview" && request.method === "POST") {
        if (roleHomeUnavailable) {
          send(503, { message: "Synthetic summary unavailable" });
          return;
        }

        if (
          noMemberships ||
          (!permissions.includes("finance.read") && !permissions.includes("management.read")) ||
          !((body.p_org === orgA && !suspendedA) || body.p_org === orgB)
        ) {
          send(403, { message: "Finance summary permission required" });
          return;
        }
        send(200, {
          period_start: "2026-12-01T00:00:00Z",
          period_end: "2027-01-01T00:00:00Z",
          offers: { count: 1, net_cents: 225000, approved_count: 1 },
          contracts: { signed_count: 0, signed_net_cents: 0, accepted_unsigned_count: 1 },
          stripe: {
            captured_at: "2026-12-28T07:00:00Z",
            excluded_currency_count: 0,
            billed_count: 1,
            billed_gross_cents: 94125,
            billed_net_cents: 75000,
            paid_count: 0,
            paid_cents: 0,
            open_count: 1,
            open_cents: 94125,
            uncollectible_count: 0,
            uncollectible_cents: 0,
          },
        });
        return;
      }
      if (url.pathname === "/rest/v1/rpc/gh_operational_accounts" && request.method === "POST") {
        if (
          noMemberships ||
          (!permissions.includes("accounts.read") && !permissions.includes("management.read")) ||
          !((body.p_org === orgA && !suspendedA) || body.p_org === orgB)
        ) {
          send(403, { message: "Accounts permission required" });
          return;
        }
        const rows =
          body.p_org === orgA && body.p_page === 0
            ? [
                {
                  id: "30000000-0000-4000-8000-000000000092",
                  name: "Synteettinen palveluasiakas",
                  business_id: "1234567-2",
                  owner: null,
                  next_action: "Täsmäytä sopimus",
                  projects: [
                    {
                      id: "70000000-0000-4000-8000-000000000092",
                      service_code: "digital_launch",
                      title: "Synteettinen julkaistu projekti",
                      published_at: "2026-12-28T07:00:00Z",
                    },
                  ],
                },
              ]
            : [];
        send(200, { count: body.p_org === orgA ? 1 : 0, rows });
        return;
      }
      if (url.pathname === "/rest/v1/rpc/gh_active_accounts" && request.method === "POST") {
        if (
          noMemberships ||
          (!permissions.includes("accounts.read") && !permissions.includes("management.read")) ||
          !((body.p_org === orgA && !suspendedA) || body.p_org === orgB)
        ) {
          send(403, { message: "Accounts permission required" });
          return;
        }
        const rows =
          body.p_org === orgA && body.p_page === 0
            ? [
                {
                  id: "30000000-0000-4000-8000-000000000091",
                  name: "Synteettinen asiakas",
                  business_id: "1234567-1",
                  owner: "Testivastaava",
                  owner_assigned: true,
                  crm_next_action: "Synteettinen suunnitelma",
                  contracts: [
                    {
                      id: "70000000-0000-4000-8000-000000000091",
                      activated_recorded_at: "2026-12-28T07:00:00Z",
                      services: [
                        { name: "Synteettinen pilotti", description: "Testipalvelukuvaus", unit: "3 kk", quantity: 1 },
                      ],
                    },
                  ],
                  task_count: 1,
                  tasks: [
                    {
                      id: "80000000-0000-4000-8000-000000000091",
                      title: "Synteettinen seurantatehtävä",
                      due_at: "2026-12-29T10:00:00Z",
                      owner: "Testivastaava",
                    },
                  ],
                },
              ]
            : [];
        send(200, { count: body.p_org === orgA ? 1 : 0, rows });
        return;
      }
      // Opt-in directory fixture models the selected organization and RLS.
      if (
        directoryData &&
        request.method === "GET" &&
        url.pathname === "/rest/v1/memberships" &&
        url.searchParams.get("select") === "profile_id,status,created_at"
      ) {
        const scope = url.searchParams.get("organization_id");
        if (!permissions.includes("organization.members_read") || scope !== `eq.${orgA}` || suspendedA || noMemberships) {
          send(403, {});
          return;
        }
        const target = url.searchParams.get("profile_id");
        const rows = [userId, directoryPeer, directoryPeer2, directorySuspended].map((id) => ({
          profile_id: id,
          status: id === directorySuspended ? "suspended" : "active",
          created_at: "2026-12-26T00:00:00Z",
        }));
        send(200, rows.filter((row) => !target || target === `eq.${row.profile_id}`));
        return;
      }
      if (
        directoryData &&
        request.method === "GET" &&
        url.pathname === "/rest/v1/profiles" &&
        url.searchParams.get("id")?.startsWith("in.")
      ) {
        if (directoryUnavailable) {
          send(503, {});
          return;
        }
        const names = [
          { id: userId, display_name: displayName },
          { id: directoryPeer, display_name: "Testijäsen Myynti" },
          { id: directoryPeer2, display_name: "Testijäsen Johto" },
        ];
        const ids = url.searchParams.get("id")?.slice(4, -1).split(",") ?? [];
        // Check the query itself: an inactive or foreign member must never be requested.
        if (url.searchParams.get("select") !== "id,display_name" || ids.some((id) => !names.some((row) => row.id === id))) {
          send(400, { message: "Invalid directory scope" });
          return;
        }
        send(200, names.filter((row) => ids.includes(row.id) && (row.id === userId ||
          (permissions.includes("organization.members_read") && !suspendedA && !noMemberships))));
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

      // Synthetic exact-count sources for the management overview, never live data.
      const managementTable = url.pathname.split("/").at(-1);
      if (
        roleHomeData &&
        request.method === "GET" &&
        ["crm_contactable_companies", "crm_contact_history", "sales_opportunities", "sales_pipeline_stages"].includes(
          managementTable ?? "",
        ) &&
        ["id,organization_id", "id,organization_id,outcome"].includes(url.searchParams.get("select") ?? "")
      ) {
        if (roleHomeUnavailable) {
          send(503, {});
          return;
        }
        if (
          !permissions.includes("sales.read") ||
          !permissions.includes("management.read") ||
          url.searchParams.get("organization_id") !== `eq.${orgA}`
        ) {
          send(403, {});
          return;
        }
        const count = managementTable === "sales_pipeline_stages" ? 1 : 23;
        response.setHeader("content-range", `0-0/${count}`);
        send(200, [
          {
            id: "30000000-0000-4000-8000-000000000091",
            organization_id: roleHomeForeignData ? orgB : orgA,
            outcome: "won",
          },
        ]);
        return;
      }
      // Opt-in protocol-fixture records for role-home regression only, never application data.
      const table = url.pathname.split("/").at(-1);
      if (contentData && table === "crm_companies" && request.method === "GET") {
        if (!permissions.includes("management.read") || url.searchParams.get("organization_id") !== `eq.${orgA}`) {
          send(403, {});
          return;
        }
        const filter = url.searchParams.get("id");
        const rows =
          filter && filter !== `eq.${contentCompany}`
            ? []
            : [{ id: contentCompany, name: "Fixture: remonttiasiakas", status: "ESTO" }];
        response.setHeader("content-range", `0-${Math.max(0, rows.length - 1)}/${rows.length}`);
        send(200, rows);
        return;
      }
      if (contentData && (table === "content_posts" || table === "content_strategies")) {
        if (!permissions.includes("management.read")) {
          send(403, {});
          return;
        }
        if (request.method === "GET") {
          if (url.searchParams.get("organization_id") !== `eq.${orgA}`) {
            send(403, {});
            return;
          }
          const rows = [...contentRecords.values()].filter((r) => r.__table === table);
          response.setHeader("content-range", `0-${Math.max(0, rows.length - 1)}/${rows.length}`);
          send(200, rows);
          return;
        }
        if (!permissions.includes("management.write")) {
          send(403, {});
          return;
        }
        if (request.method === "POST") {
          if (
            typeof body.id !== "string" ||
            body.organization_id !== orgA ||
            body.company_id !== contentCompany ||
            body.created_by !== userId ||
            body.updated_by !== userId
          ) {
            send(403, {});
            return;
          }
          if (contentRecords.has(body.id)) {
            send(409, { code: "23505" });
            return;
          }
          const row = {
            ...body,
            __table: table,
            revision: 1,
            review_ref: "",
            approval_ref: "",
            rights_status: "pending",
            rights_ref: "",
            published_on: null,
            publication_url: "",
            reach: null,
            engagement: null,
            clicks: null,
            leads: null,
            metrics_source: "",
          };
          contentRecords.set(body.id, row);
          send(201, row);
          return;
        }
        if (request.method === "PATCH") {
          const id = url.searchParams.get("id")?.slice(3) ?? "",
            row = contentRecords.get(id);
          const allowed = url.searchParams.get("stage");
          if (
            !row ||
            row.__table !== table ||
            url.searchParams.get("organization_id") !== `eq.${orgA}` ||
            url.searchParams.get("company_id") !== `eq.${contentCompany}` ||
            url.searchParams.get("revision") !== `eq.${row.revision}` ||
            (allowed && !allowed.slice(4, -1).split(",").includes(String(row.stage)))
          ) {
            send(200, []);
            return;
          }
          const updated = { ...row, ...body };
          contentRecords.set(id, updated);
          send(200, [updated]);
          return;
        }
      }
      if (researchData && (table === "crm_research_workspace" || table === "crm_research_assignments")) {
        const base = {
          id: researchId,
          organization_id: orgA,
          company_id: contentCompany,
          assigned_to: userId,
          work_task_id: contentCompany,
          batch_no: 1,
          position: 1,
          company_name: "Fixture: oma tutkimuskohde",
          business_id: "1234567-1",
          website_domain: "example.invalid",
          municipality: "Espoo",
          industry: "remodeling",
          employees: 4,
          crm_status: "EPÄSELVÄ",
          task_title: "Fixture: tutkimustehtävä",
          task_due_at: null,
          source_url: "",
          finding: "",
          contact_hint: "",
          assessment: "pending",
          state: "open",
          revision: 1,
          updated_at: "2026-01-01T10:00:00Z",
          submitted_at: null,
        };
        const own = { ...base, ...researchDraft };
        if (!permissions.includes("management.read") || url.searchParams.get("organization_id") !== `eq.${orgA}`) {
          send(403, {});
          return;
        }
        if (table === "crm_research_workspace" && request.method === "GET") {
          const manager = permissions.includes("management.write") && permissions.includes("sales.read");
          if (!manager && url.searchParams.get("assigned_to") !== `eq.${userId}`) {
            send(403, {});
            return;
          }
          const rows = [
            researchForeignData
              ? { ...own, organization_id: orgB, company_name: "Fixture: vieras tutkimuskohde" }
              : own,
            ...(manager
              ? [
                  {
                    ...base,
                    id: otherResearchId,
                    assigned_to: otherResearchOwner,
                    company_name: "Fixture: tiimin tutkimuskohde",
                    position: 2,
                  },
                ]
              : []),
          ];
          response.setHeader("content-range", `0-${rows.length - 1}/${rows.length}`);
          send(200, rows);
          return;
        }
        if (table === "crm_research_assignments" && request.method === "PATCH") {
          if (!permissions.includes("management.write")) {
            send(403, {});
            return;
          }
          if (
            url.searchParams.get("id") !== `eq.${researchId}` ||
            url.searchParams.get("assigned_to") !== `eq.${userId}` ||
            url.searchParams.get("revision") !== `eq.${own.revision}` ||
            own.state !== "open" ||
            url.searchParams.get("state") !== "eq.open"
          ) {
            send(200, []);
            return;
          }
          if (
            Object.keys(body).some((k) => !["source_url", "finding", "contact_hint", "assessment", "state"].includes(k))
          ) {
            send(400, {});
            return;
          }
          researchDraft = {
            ...body,
            revision: Number(own.revision) + 1,
            submitted_at: body.state === "submitted" ? "2026-01-01T10:01:00Z" : null,
          };
          send(200, [{ ...own, ...researchDraft }]);
          return;
        }
        send(403, {});
        return;
      }
      const homeTables = [
        "work_tasks",
        "work_shifts",
        "sales_tasks",
        "sales_targets",
        "crm_active_opportunities",
        "crm_contactable_companies",
      ];
      if (roleHomeData && table === "work_tasks" && ["POST", "PATCH"].includes(request.method ?? "")) {
        if (!permissions.includes("management.write") || !permissions.includes("management.read")) {
          send(403, {});
          return;
        }
        if (request.method === "POST") {
          if (
            typeof body.id !== "string" ||
            body.organization_id !== orgA ||
            body.assigned_to !== userId ||
            body.created_by !== userId ||
            body.status !== "open" ||
            emptyWrites
          ) {
            send(400, {});
            return;
          }
          if (personalWork.has(body.id)) {
            send(409, { code: "23505" });
            return;
          }
          personalWork.set(body.id, body);
          send(201, body);
          return;
        }
        const id = url.searchParams.get("id")?.slice(3) ?? "";
        const task = personalWork.get(id);
        if (
          !task ||
          url.searchParams.get("organization_id") !== `eq.${orgA}` ||
          url.searchParams.get("assigned_to") !== `eq.${userId}` ||
          url.searchParams.get("status") !== `eq.${task.status}` ||
          emptyWrites
        ) {
          send(200, []);
          return;
        }
        if (
          !["in_progress", "done"].includes(String(body.status)) ||
          Object.keys(body).some((k) => !["status", "completed_at"].includes(k))
        ) {
          send(400, {});
          return;
        }
        const updated = { ...task, ...body };
        personalWork.set(id, updated);
        send(200, [updated]);
        return;
      }
      if (roleHomeData && table && homeTables.includes(table) && request.method === "GET") {
        if (roleHomeUnavailable) {
          send(503, { message: "Synthetic unavailable" });
          return;
        }
        if (url.searchParams.get("organization_id") !== `eq.${orgA}`) {
          send(403, {});
          return;
        }
        const salesData = !["work_tasks", "work_shifts", "sales_targets"].includes(table);
        if (salesData && !permissions.includes("sales.read")) {
          send(403, {});
          return;
        }
        const ownOnly = url.searchParams.get("assigned_to") === `eq.${userId}`;
        if (!ownOnly && !permissions.includes(salesData ? "management.read" : "management.write")) {
          send(403, {});
          return;
        }
        const day = helsinkiDay(new Date());
        const workWindow = helsinkiWorkWindow(new Date());
        const target = {
          metric_unit: "yritystä",
          target_value: "100.00",
          period_start: workWindow.day,
          period_end: workWindow.day,
        };
        const start = Date.parse(day.start);
        const end = Date.parse(day.end);
        const date = (millis: number) => new Date(millis).toISOString();
        const own = { id: randomUUID(), organization_id: orgA, assigned_to: userId };
        const colleague = { id: randomUUID(), organization_id: orgA, assigned_to: foreignOrg };
        const foreign = { id: randomUUID(), organization_id: orgB, assigned_to: userId };
        const work = { description: null, priority: 1, status: "open" };
        const rows: Record<string, unknown>[] =
          table === "work_tasks"
            ? [
                { ...own, ...work, title: "Fixture: oma tänään", due_at: date(start + 3600000) },
                { ...own, id: randomUUID(), ...work, title: "Fixture: oma erääntynyt", due_at: date(start - 1000) },
                { ...own, id: randomUUID(), ...work, title: "Fixture: oma tuleva", due_at: date(end) },
                { ...own, id: randomUUID(), ...work, title: "Fixture: oma aikatauluttamaton", due_at: null },
                {
                  ...own,
                  id: randomUUID(),
                  ...work,
                  status: "done",
                  title: "Fixture: oma valmis tehtävä",
                  due_at: date(start),
                  completed_at: date(start + 3000),
                },
                { ...colleague, ...work, title: "Fixture: kollegan tänään", due_at: date(start + 7200000) },
                {
                  ...colleague,
                  id: randomUUID(),
                  ...work,
                  status: "done",
                  title: "Fixture: kollegan valmis tehtävä",
                  due_at: date(start),
                  completed_at: date(start + 4000),
                },
                { ...foreign, ...work, title: "Fixture: vieras organisaatio", due_at: date(start) },
              ]
            : table === "work_shifts"
              ? [
                  {
                    ...own,
                    label: "Fixture: oma vuoro",
                    starts_at: date(start + 3600000),
                    ends_at: date(start + 7200000),
                    status: "confirmed",
                    notes: "Fixture: palkaton tauko",
                  },
                  {
                    ...own,
                    id: randomUUID(),
                    label: "Fixture: oma tuleva vuoro",
                    starts_at: date(end + 3600000),
                    ends_at: date(end + 7200000),
                    status: "draft",
                    notes: null,
                  },
                  {
                    ...colleague,
                    label: "Fixture: kollegan vuoro",
                    starts_at: date(start + 3600000),
                    ends_at: date(start + 7200000),
                    status: "confirmed",
                    notes: null,
                  },
                  {
                    ...foreign,
                    label: "Fixture: vieras organisaatio",
                    starts_at: date(start + 3600000),
                    ends_at: date(start + 7200000),
                    status: "confirmed",
                    notes: null,
                  },
                  {
                    ...own,
                    id: randomUUID(),
                    label: "Fixture: peruttu vuoro",
                    starts_at: date(start),
                    ends_at: date(end),
                    status: "cancelled",
                    notes: null,
                  },
                ]
              : table === "sales_targets"
                ? [
                    { ...own, ...target, metric_code: "verified_company_queue" },
                    { ...colleague, ...target, metric_code: "fixture_kollegan_tavoite" },
                    {
                      ...own,
                      id: randomUUID(),
                      assigned_to: null,
                      ...target,
                      metric_code: "fixture_organisaatiotavoite",
                    },
                    {
                      ...own,
                      id: randomUUID(),
                      ...target,
                      assigned_to: null,
                      metric_code: "paid_new_customers",
                      metric_unit: "maksavaa asiakasta",
                      target_value: "3.00",
                    },
                    {
                      ...own,
                      id: randomUUID(),
                      ...target,
                      assigned_to: null,
                      metric_code: "new_monthly_billing_eur",
                      metric_unit: "EUR/kk, ALV 0 %",
                      target_value: "2250.00",
                    },
                    { ...foreign, ...target, metric_code: "fixture_vieras_tavoite" },
                    {
                      ...own,
                      id: randomUUID(),
                      ...target,
                      period_start: "2000-01-01",
                      period_end: "2000-01-02",
                      metric_code: "fixture_vanhentunut_tavoite",
                    },
                  ]
                : table === "sales_tasks"
                  ? [
                      {
                        ...own,
                        id: "00000000-0000-0000-0000-000000000123",
                        prospect_id: randomUUID(),
                        opportunity_id: null,
                        automation_key: "contact_followup",
                        title: "Fixture: oma myyntitehtävä",
                        status: "open",
                        due_at: date(start + 1000),
                      },
                      {
                        ...colleague,
                        prospect_id: randomUUID(),
                        opportunity_id: null,
                        automation_key: null,
                        title: "Fixture: kollegan myyntitehtävä",
                        status: "open",
                        due_at: date(end),
                      },
                      {
                        ...foreign,
                        prospect_id: randomUUID(),
                        opportunity_id: null,
                        automation_key: null,
                        title: "Fixture: vieras organisaatio",
                        status: "open",
                        due_at: date(start),
                      },
                    ]
                  : table === "crm_active_opportunities"
                    ? [
                        {
                          ...own,
                          prospect_id: randomUUID(),
                          title: "Fixture: oma mahdollisuus",
                          estimated_monthly_value_cents: 75000,
                          next_action: "Soita",
                        },
                        {
                          ...colleague,
                          prospect_id: randomUUID(),
                          title: "Fixture: kollegan mahdollisuus",
                          estimated_monthly_value_cents: null,
                          next_action: "Varmista",
                        },
                      ]
                    : [
                        {
                          ...own,
                          name: "Fixture: oma jonoyritys",
                          next_action: "Kontaktoi",
                          status: "OK",
                          icp_score: 100,
                        },
                      ];
        if (table === "work_tasks") rows.push(...personalWork.values());
        let filtered = rows.filter((row) => row.organization_id === orgA && (!ownOnly || row.assigned_to === userId));
        const statuses = url.searchParams.get("status");
        if (statuses?.startsWith("in.(")) {
          const values = statuses.slice(4, -1).split(",");
          filtered = filtered.filter((row) => values.includes(String(row.status)));
        }
        if (statuses?.startsWith("eq.")) filtered = filtered.filter((row) => row.status === statuses.slice(3));
        for (const column of ["due_at", "starts_at", "ends_at", "period_start", "period_end"]) {
          for (const condition of url.searchParams.getAll(column)) {
            const [op, ...rest] = condition.split(".");
            const value = rest.join(".");
            filtered = filtered.filter((row) => {
              if (op === "is") return row[column] === null;
              if (typeof row[column] !== "string") return false;
              const instant = Date.parse(row[column] as string);
              const boundary = Date.parse(value);
              return op === "gte"
                ? instant >= boundary
                : op === "lte"
                  ? instant <= boundary
                  : op === "lt"
                    ? instant < boundary
                    : op === "gt"
                      ? instant > boundary
                      : false;
            });
          }
        }
        if (roleHomeForeignData && filtered.length) {
          filtered[0] = {
            ...filtered[0],
            organization_id: orgB,
            title: "Fixture: luvaton tietue",
            label: "Fixture: luvaton tietue",
            metric_code: "fixture_luvaton_tavoite",
          };
        }
        response.setHeader("content-range", `0-${Math.max(filtered.length - 1, 0)}/${filtered.length}`);
        send(200, filtered.slice(0, Number(url.searchParams.get("limit") ?? 100)));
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
