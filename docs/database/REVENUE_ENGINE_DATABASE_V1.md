# GH_OS_REVENUE_ENGINE_DATABASE_V1 — draft / release hold

## Read-only production audit (2026-12-26)
Project `twrpjexrsicaifnleewa`: PostgreSQL 17.12. All 13 public base tables have RLS enabled. The four recorded versions are 20261226021432 (RBAC), 20261226021439 (metadata), 20261226040118 (CRM), and 20261226040419 (intake). One organization, one membership, one Auth user; 49 CRM companies (0 OK, 17 HOLD, 7 ESTO, 25 EPÄSELVÄ), 0 contacts, 0 contact-history rows, 0 import report rows, 166 intake rows (90 prospect, 76 suppression). Of the suppression source rows, 67 are HOLD and 9 ESTO; all remain blocked/review-required. No customer/user records exported. The security advisor returned one warning: [leaked password protection disabled](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). No setting was changed. Membership default is still active; Security Hardening V2 is a separate, unapproved candidate.

The unified RC branch only contains the first two migration files. Base chosen: `feat/production-crm-v1` at `447e13b15e56d83fd87e9edd7e717cecf90d40f6`, which carries all four existing versions. The initial manifest on this branch was stale (two obsolete filenames and missing CRM/intake); manifest reconciled with all four Git blobs and the new CLI migration. Old SQL bytes are unchanged. Version matching is verified against the live ledger; byte equivalence is verified against the repository blobs, not against a production SQL dump.

## Model / data dictionary

Twelve public logical resources, nine new base tables and three **security-invoker, SELECT-only API aliases**; this is intentional to avoid two competing company/contact/history masters. Existing `crm_companies`, `crm_contacts`, `crm_contact_history`, `crm_intake_records` and `crm_import_reports` remain intact and usable. `crm_contact_history` receives an optional opportunity FK. Views follow underlying RLS. Every new row is tenant-bound, with composite foreign keys for all cross-table references. No hard delete via API. Server-generated UUID and timestamps unless noted. Nullable fields below marked `?`. All text sizes, allowed states, uniqueness and FK actions are normative in the SQL; prices are integer cents, EUR only, not a quotation or pricing rule.

| Logical resource | Canonical storage / fields | Integrity / purpose |
| --- | --- | --- |
| companies | crm_companies: id, organization_id, business_id, name, municipality, industry, uusimaa, employees?, projects_over_3000, decision_maker_verified, icp_score (generated), status, status_evidence, assigned_to?, next_action, website_domain, created_at | Existing Finnish business-ID checksum, unique tenant/business ID; default EPÄSELVÄ; existing ICP scoring and opt-out guard. |
| contacts | crm_contacts: id, organization_id, company_id, name, title, email, phone, created_at | Canonical primary company; no separate duplicate person register. |
| company_contacts | organization_id, company_id, contact_id, created_at | Composite PK; canonical contact link automatically populated; optional additional org-local links. |
| prospects | id, organization_id, company_id?, intake_record_id?, assigned_to?, next_action, created_at, updated_at | At least one company or source; unique company/source within tenant; no fabricated Y-ID; assigned seller can claim an unassigned row; linked company cannot be replaced. |
| prospect_research | id, organization_id, prospect_id, actor_id, source_url, finding, created_at | Append-only source findings; HTTP(S) URL shape; actor from Auth. |
| prospect_verifications | id, organization_id, prospect_id, research_id, actor_id, criterion, result, note, created_at | Append-only evidence: industry/region/employee_count/project_value/decision_maker; confirmed/rejected/unknown; latest per criterion wins. |
| prospect_reviews | id, organization_id, prospect_id, actor_id, decision, reason, created_at | Append-only review: OK/HOLD/ESTO/EPÄSELVÄ; OK only for eligible CRM company, five current confirmed criteria and no matching suppression source; ESTO only after recorded company suppression. No automatic contact or activation. |
| suppression_list | id, organization_id, company_id, actor_id?, reason, created_at | Unique company-level durable opt-out; operator-backfilled actor may be null. New entry atomically sets CRM ESTO; legacy ESTO transition is captured. Unresolved name/domain evidence stays in existing intake guard. No removal API. |
| sales_pipeline_stages | id, organization_id, code, label, position, outcome, active, created_at, updated_at | Operator-managed config; open/won/lost outcome; unique code/order per tenant; no unapproved seed data. |
| sales_opportunities | id, organization_id, prospect_id, company_id, stage_id, assigned_to, title, estimated_monthly_value_cents?, currency, next_action, expected_close_on?, created_at, updated_at | Requires current five confirmed criteria, latest OK review, assigned ICP=100 CRM company in OK state, no unresolved suppression and active org-local stage. Stage transitions not an automatic contract or revenue recognition. |
| sales_activities | crm_contact_history: id, organization_id, company_id, actor_id, kind, channel, note, occurred_at, opportunity_id? | Existing append-only contact/followup/history/opt_out; optional opportunity must belong to same company and tenant. Existing seller queue and suppression rules remain in force. |
| sales_tasks | id, organization_id, prospect_id, opportunity_id?, assigned_to, title, due_at?, status, created_at, updated_at | Open/done/cancelled; task attached to prospect, optional opportunity must belong to that prospect; self-owned mutation. |

### Relationships and transition
`organizations 1:N companies / prospects / stages`; `companies N:M contacts via company_contacts` (primary company remains `crm_contacts.company_id`); `prospects 1:N research / verifications / reviews / opportunities / tasks`; `research 1:N verifications`; `stages 1:N opportunities`; `opportunities 1:N tasks / activities`; `company 0:1 company-level suppression`. Legacy intake stays source-of-truth for unresolved source rows and raw evidence; no blind merge, no fabricated identifiers and no duplicate raw import.

On approval, the migration creates prospect shells for existing canonical companies, primary contact links and suppression rows for existing ESTO companies; it neither changes existing eligibility nor turns intake records into sale-ready prospects. The existing 90 prospect source rows must be reconciled with reviewed company identity separately; unresolved suppression remains effective. New CRM companies can be linked by explicitly creating a prospect; contact links and ESTO transitions are synchronized by triggers. CRM APIs remain the write path for the three canonical CRM entities. No frontend or live outbound integration is added here.

### RLS matrix
All nine tables enable RLS; explicit revokes for PUBLIC, anon, authenticated and service_role are followed by minimal authenticated column grants. All reads require existing live `sales.read` in the row organization. No new role grants. A technical admin, finance, accounts, suspended/inactive membership, or anonymous Auth user gets no sales data unless independently granted an existing active sales role. A management-only role is not automatically a sales role.

| Resource | Create | Update | Delete |
| --- | --- | --- | --- |
| companies / contacts / activities aliases | No (legacy CRM endpoint only) | No (legacy CRM endpoint only) | No |
| company_contacts | sales.create | No | No |
| prospects | sales.create, self-assignment | sales.update, own or unassigned → self | No |
| research / verifications | sales.create, caller actor | No | No |
| reviews | sales.read + management.write, caller actor | No | No |
| suppression_list | sales.update, caller actor | No | No |
| pipeline stages | DB operator only | DB operator only | No API |
| opportunities / tasks | sales.create, caller owner | sales.update, caller owner and immutable tenant/FKs | No |

No new SECURITY DEFINER functions; reuse the existing private caller-bound RBAC predicate. All new trigger functions have empty search_path, explicit grants revoked, and run as invoker. Suppression is not removable through ordinary application flows. Shared org sales reads follow the existing CRM model, not private individual read access. SQL guards do not implement a marketing sender; a future outbound worker must recheck suppression/approval and active membership immediately before delivery, and must not treat a review or task as send authorization. Research URL content and notes are untrusted application data.

### Migration and release
- Run migration only on an isolated database until separate approval. Version `20261226041224` generated by Supabase CLI 3.8.0. No production application or repair.
- Existing Security Hardening V2 must be integrated and tested independently (no invented third version; production has four versions already). Reconcile unified RC with the four migration versions, regenerate candidate types, confirm full Auth/PostgREST and frontend write contract.
- Verify native PostgreSQL 17 CI and the disposable fixture runner; inspect GitHub job results, run true local Supabase Auth/PostgREST and negative HTTP cases, verify security/performance advisors on test environment and test upgrades against representative synthetic existing data.
- Confirm stage catalog and approval ownership with business owner; no stage, price, account, permission, or user activation is authorized by this branch.
- Preflight approved release: inspect counts and latest ledger again, back up, test restoration, validate no duplicate IDs, dry-run under representative data, review lock duration, generate actual Supabase types from test instance, reconcile production types only after approved deployment.
- No Vercel changes, production DDL/DML, user activation, or main merge. No tests against real customer data.

Documentation reference: [Supabase RLS and table grants](https://supabase.com/docs/guides/database/postgres/row-level-security). Changelog reviewed; no relevant breaking changes to these ordinary Postgres grants, constraints or security-invoker views identified.

### Reproducible local validation
- Supabase CLI 3.8.0 created the timestamped file.
- Disposable PostgreSQL 17.5 (PGlite 0.3.15, WASM) and the repository-pinned PGlite 0.6.4 (PostgreSQL 19.0): complete five-version chain, 726/726 SQL assertions (632 baseline + 94 Revenue Engine). Populated synthetic tenants, upgrade preservation, tenant reads/writes, actor spoofing, reviews, verification, source provenance, stage selection, opt-out and no client deletion. The test Auth fixture simulates claims; it is **not** GoTrue/PostgREST.
- Manifest tampering tests: 2/2; catalog-generated candidate TypeScript drift check passed. The candidate generator covers tables, read-only views, generated columns and public RPCs. Existing production snapshot is untouched; candidate catalog types are not a real Supabase CLI generation.
- Native PostgreSQL 17 GitHub workflow added; actual Actions completion and true Auth/PostgREST end-to-end testing are separate mandatory gates. No assertion here that CI or full app build has passed.
