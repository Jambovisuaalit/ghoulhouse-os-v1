# GH_OS_SALES_AGENT_IDENTITY_IMPLEMENTATION_V1 — Draft review

## Scope

A review-only candidate for an isolated test environment. No production schema or identity activation, no customer contact, no new channel or commercial commitment. The OS remains the single operational CRM. This file intentionally contains no production configuration, ledger evidence, customer data or secrets. Review the separate private ledger reconciliation before any deployment.

The candidate is deliberately outside the automatically applied migration directory. It requires the already published contact-eligibility candidate and checks prerequisite guard definitions from repository source; unexpected schema state aborts the transaction. Existing operator eligibility/suppression predicates are retained, with a stricter independent agent source-denial check.

## Identity and API contract

- Separate exclusive `sales_agent` membership; no legacy sales, management, finance or HR permissions. The private mandate is disabled by default, expires within 14 days, and requires an active approver with management.write. There is no provisioned account or enabled mandate in this change.
- `gh_agent_executor`: NOLOGIN, NOINHERIT, NOBYPASSRLS, narrow grants and explicit row-level policies. The owner is not a customer-table owner. No API identity can assume it.
- Exactly three RPCs: `gh_agent_queue` (owned, dual-assigned approved companies, 1–50 rows), `gh_agent_catalog` (one approved current product release), and `gh_agent_prepare` (internal source research and next action, revision check, idempotency, atomic readback). Explicit raw-source denials, suppression, stale approval, prior contact, missing contact route and mismatched assignment block preparation. No contact data returned. No send, offer, contract or payment mutation.
- `POST /api/sales-agent`: verified user bearer through Supabase Auth and same token to PostgREST; only fixed action-specific parameter lists, no service key, cookie fallback or arbitrary RPC. Strict JSON, bounded inputs, private no-store response and sanitized errors. The database enforces its own authorization even for direct RPC calls.

## Test-only gateway

Disabled by default and always disabled in production. Only an independently authorized, separately configured Preview test project may enable the gateway. Required environment configuration:

- VERCEL_ENV=preview, GH_OS_SALES_AGENT_PREVIEW_ENABLED=true
- GH_OS_SALES_AGENT_TEST_SUPABASE_URL and GH_OS_SALES_AGENT_TEST_PUBLISHABLE_KEY: isolated test Supabase URL and publishable key
- NEXT_PUBLIC_SUPABASE_URL: existing app endpoint; GH_OS_SALES_AGENT_PRODUCTION_SUPABASE_URL: separately verified production endpoint. Both must differ from the agent test project.

The test Auth project must disable sign-up and anonymous users. Do not populate variables, install candidate remotely, provision an identity or enable its mandate until the separate test project is confirmed. Never copy production customer data or secrets to Preview.

## Verification

Run the following only on disposable synthetic fixtures:

- `node scripts/sales-agent-identity-test.mjs` (in-memory, manifest-verified repository migrations).
- `node scripts/sales-agent-identity-test.mjs --pg17` (fresh loopback database named gh_agent_fixture, PostgreSQL 17 only). The script refuses pre-existing auth/gh_private schemas. GitHub Actions uses a pinned PostgreSQL 17 service; no external DB credentials. Tests cover two concurrent same-key writes and changed-payload conflicts.
- `node --import tsx --test tests/sales-agent/gateway.test.ts` (simulated Auth and transport).
- Existing database, contact eligibility and research assignment regressions.
- Build and local HTTP smoke: disabled endpoint returns generic 404, never calls a backend.

Do not merge until the private ledger/catalog and all RPC grants are reconciled, human atomic dual-allocation workflow is tested, and isolated actual Auth/PostgREST Preview tests pass: unauthenticated, anonymous, invalid/expired/revoked mandate; valid synthetic subject/tenant; exact catalog; atomic preparation, readback and repeat; foreign tenant/owner; explicit source denial; restricted access; no outbound. Disable/revoke the test subject afterward. Keep this PR Draft until specifically approved.
