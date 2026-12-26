# GH_OS_PRODUCTION_CRM_V1

## Scope and rollout
Feature branch based on release/production-implementation-v1. No production deployment or schema changes by this commit.
Database target: ghoulhouse-os-v1-eu (twrpjexrsicaifnleewa). Read-only audit confirmed the eight RBAC foundation tables and existing caller-bound permission predicate. Audit also confirmed zero organizations, zero active memberships and zero sales assignments.

- The CRM uses the authenticated SSR client, per-request sales.read/create/update checks and organization-scoped RLS; no service-role client.
- Unique Finnish business ID per organization, database checksum validation, bounded CSV import (50 rows, exact business_id;name;municipality header), duplicate report, no updates to existing imported records.
- Score: five equal 20-point criteria: remodeling, Uusimaa, 2–10 employees, projects over EUR 3000, verified decision maker. This transparent proposed weighting is not an external validation of company information. Unknown evidence scores zero.
- Seller may reserve an unassigned company for self; only ICP 100 and verified OK appear in own active queue. Own HOLD or incomplete companies are displayed separately as research/follow-up work, not as contact-ready. Shared CRM is visible to the authorized sales role in that organization. Management and technical roles do not inherit sales permissions.
- Review status is manual; source/evidence required for OK. History creates HOLD unless already ESTO. Marketing opt-out becomes ESTO and ordinary application actions cannot remove it. No outgoing communications are sent.
- Contacts, history and reports are persistent once database candidate is installed; contact and history view are bounded to 100 and 50 newest records respectively on the company card. Register and queue are paginated.
- Existing prospect/suppression files have NOT been imported, and no contact has been approved for outreach.

## Remaining deployment prerequisites
1. CLI-generated migration: `supabase/migrations/20261226040118_gh_os_production_crm_v1.sql` (applied to EU production).
2. Review migration, run build and verify real authenticated RLS in an isolated environment, including opt-out, role removal and cross-organization reads/writes. Do not mark the candidate as applied.
3. Explicit production migration approval and provisioning (organization, verified Ville auth identity, active membership and sales role), followed by safe CSV import.
4. Production promotion to ghoulhouse.app only after required gates; no additional visual QA cycle. No access-control weakening.

\n## Go-live update\nThe operator applied the CRM and intake migrations in the target EU project; their recorded DB migration versions are 20261226040118 and 20261226040419. The intake table preserves source-only rows and raw evidence, with operator-only raw source access. Data was imported into the target organization without granting any outreach eligibility. The sales user has an invitation and the sales role only; activation awaits the employee. No CRM data or private source file is committed to this repository.\n