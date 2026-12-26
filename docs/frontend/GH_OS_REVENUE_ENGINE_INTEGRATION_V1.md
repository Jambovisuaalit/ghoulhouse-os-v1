# Revenue Engine integration V1
Status: implementation pending; no production authorization.
Base: PR #14, bb57b1009baaed2c1a0bc0bbdcbb8ee70b4ffc75.
Reuse workspaceContext, request-scoped client, requirePermission, CRM save route and canonical company registry. Existing Auth tests use a fixture, not GoTrue.

## Vertical slice
1. Existing company or unresolved intake -> prospect (no automatic eligibility).
2. Append source-backed research and five criterion verifications.
3. Management with sales.read and management.write records review; preserve history.
4. Assigned seller creates opportunity only after database eligibility checks; select an active configured stage, never seed production stages implicitly.
5. Create and complete assigned tasks, record activity via canonical CRM history. No outbound automation.

## Release gates
- Local disposable Supabase stack, synthetic users in two organizations, invite-only Auth, real password login and PostgREST requests. Reject non-loopback targets before any test write; no production credentials.
- Test positive workflow and cross-tenant read/write, anonymous access, technical role, suspended membership, unapproved prospect, suppression, actor spoofing, duplicate opportunity and wrong owner.
- Test actual browser login, organization selection, CRM forms and persisted results. Test legacy CRM regression and suppression after opportunity creation.
- Reconcile Security Hardening V2 and migration manifest; generated types, lint, typecheck, build, CI and browser checks.
- Review race conditions and current eligibility at every outbound action; no outbound action enabled in this slice.
- No production migration, main merge, Vercel change or real user activation without separate approval.
