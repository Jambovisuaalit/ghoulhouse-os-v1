# GH_OS_RBAC_RLS_FOUNDATION_V1 — 1.0.0 (candidate)
26.12.2026 | Not approved for production

## Baseline
Repository Jambovisuaalit/ghoulhouse-os-v1; auth branch identical to main (e6b33d97bff7659ea63179b5e31bd8fe43f91276). Supabase fvhrvldkwgcmkllchuqc: public tables 0, migrations 0 by read-only integration. No production writes. Source search found no memberships references, and supabase/config.toml was not found. Full repository tree not independently enumerated; reconcile before merge.

## Schema and threat model
Organizations 1:N memberships; profiles (minimal identity linked to auth.users) 1:N memberships; membership_roles N:M roles by composite (organization_id, profile_id); role_permissions N:M permissions; organizations 1:N audit_logs. Catalogs are shared immutable templates, never global role assignments. Multiple memberships do not transfer permissions across organizations. Membership suspension and organization deactivation deny organization access on subsequent DB requests. No user-supplied role/subject or editable JWT metadata is trusted. Anonymous Auth users denied. Identity profile is not an HR record; own display name remains editable even without active membership.

| Role | Explicit area permissions |
|---|---|
| management | management.read/write, organization.members_read, audit.read |
| sales | sales.read/create/update |
| accounts | accounts.read/create/update |
| production | production.read/create/update |
| finance | finance.read/create/update |
| hr | hr.read/create/update |
| technical_admin | technical.read/update |

No delete permission is assigned. Management does not automatically get Finance/HR; grant separate memberships roles explicitly. The technical role is not a database superuser or role administrator. All authenticated users can read their own minimal profile and generic role catalogs. Active members can read their organization, own membership and own assigned roles; management can also read that organization's membership roster, assignments and access audit. Other organization's roles/data invisible absent separate membership. No public grants.

## Provisioning and audit
No client can create organizations or profiles, join organizations, change roles, edit catalogs or write/delete logs. Initial provisioning and subsequent explicit role changes require an independently authorized, reviewed database operator process. Do not expose service-role keys, or grant membership based on email domain or request parameters. Seed no live organizations/users. Suspend membership or remove role to revoke access; isolated CI tests confirm this behavior at database level. Security-definer predicates are in non-exposed gh_private with fixed search_path and caller-bound auth.uid(); public RPC is SECURITY INVOKER. Keep gh_private excluded from Data API exposed schemas. Audit triggers log organization, membership and role assignment mutations with narrow metadata. Database owners can modify audit rows, so this is not tamper-proof; external immutable audit and retention are follow-on requirements. Catalog modifications belong to separate reviewed migrations. Privileged DB operations and Auth config are outside app RBAC.

## Server contract (not yet connected to SSR)
Call requirePermission(requestScopedSupabaseSSRClient, organizationId, 'sales.read') after verified getUser() before server-side data access. Use only user's session client; RPC calls evaluate actual DB permission. On authorization failure return 403 or appropriate login response, no privileged fallback. All later business tables must have their own RLS and explicit read/write grants; the permission registry alone does not protect nonexistent business tables. For a future sales table, add SELECT with gh_private.has_permission(organization_id,'sales.read'), INSERT WITH CHECK for sales.create, UPDATE both USING and WITH CHECK for sales.update plus immutable org ID, no DELETE grant/policy. Recheck on each operation, not cached cross-request. The SSR integration remains a separate blocker.

## Migration lifecycle
Supabase CLI 2.81.3 generated the migration name in an empty CI runner folder (run 51860832007). The reviewed SQL is now in `supabase/migrations/20261226021432_gh_os_rbac_rls_foundation_v1.sql`. The branch is unmerged; the CI applies SQL only to a disposable runner database. Before any release, reconcile migration history, initialize a separate local Supabase stack, test the actual Auth/PostgREST experience and run advisors. Never link production or use db push against a remote project without explicit approval. Production deployment is not part of this task.

## Isolated verification
Node tests (12) validate pure server guard behavior with fake clients. The CI job starts a disposable PostgreSQL 17 service, creates minimal fixtures for Supabase auth.uid()/auth.jwt()/auth.users, applies the migration and runs real RLS/grant assertions under anon/authenticated. This tests PostgreSQL authorization, **not** real Supabase JWT verification, PostgREST configuration, SSR integration or application E2E. No remote DB URL/keys. SQL test transaction rolls back fixture data. No production migration. Future local-Supabase tests must also prove authentic JWT/REST access, cross-tenant business table CRUD, session revocation and RLS notices. Production GO requires all gates and explicit approval.

## References
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/api/securing-your-api
- https://supabase.com/docs/guides/deployment/database-migrations
- https://github.com/Jambovisuaalit/ghoulhouse-os-v1/compare/main...feat/auth-security-v1

## Verification evidence — initial commit
- GitHub Actions push run 51860611683: success; PostgreSQL 17.12: 120 passing assertions; local server guard: 12/12. PR run 51860633639: success.
- https://github.com/Jambovisuaalit/ghoulhouse-os-v1/actions/runs/51860611683
- https://github.com/Jambovisuaalit/ghoulhouse-os-v1/actions/runs/51860633639
- Database service isolated to CI; the next workflow revision pins the verified image digest and binds the test port to loopback. Full Supabase SSR/REST/E2E still unverified.

## Follow-up verification — run 51860832007
- Supabase CLI-generated path confirmed; locked dependency install, TypeScript, dependency audit (0 vulnerabilities reported), and local Next.js build passed.
- Lint flagged the optional Next.js server-only marker. Next.js handles it internally; a narrow documented Biome exception retains the server-only protection without changing dependency versions or disabling broader lint rules. Existing highlighter array-index key warning is outside this scope.
- https://nextjs.org/docs/app/getting-started/server-and-client-components
- https://github.com/Jambovisuaalit/ghoulhouse-os-v1/actions/runs/51860832007
