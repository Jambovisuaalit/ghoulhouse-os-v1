# GH_OS_ROLE_HOME_V1

## Scope

The authenticated workspace starts on the highest-priority permitted dashboard: management, accounts, then sales. A user with multiple permissions may switch among their permitted dashboards. The three existing `/workspace/dashboard/{management,accounts,sales}` routes use the same live component and enforce the corresponding permission anew on each request. The six-menu sidebar and existing operational routes remain intact; other previously hidden dashboard placeholders are not added to navigation.

## Verified live sources and limits

Read-only inspection of Supabase `twrpjexrsicaifnleewa` confirmed RLS and authenticated SELECT on `work_tasks`, `work_shifts`, `sales_tasks` and security-invoker `crm_active_opportunities`, `crm_contactable_companies`. At inspection, project-wide aggregate counts included 24 open work tasks, 4 confirmed shifts, no active opportunity or contactable-company rows; these are **not** per-user counts, seeds, or hardcoded UI data. The application reads only the current authenticated organization's permitted rows. No changes were made to tables, grants, or policies.

- All active workspace members: own open/in-progress work tasks, own confirmed shifts overlapping today. No other user's work is exposed. Today is [midnight, next midnight) in Europe/Helsinki, including DST. Past-due tasks, today's work, upcoming work and undated tasks are separate. Completed and cancelled tasks are excluded.
- Management: organization-wide today/overdue work task summary only if `management.read` **and** `management.write` allow it (existing live RLS). Sales information only with additional `sales.read`; management sees organization-scoped pipeline, never estimated opportunity amounts as booked revenue. Their own sales tasks remain personal.
- Accounts: own assigned work tasks and shifts. Live schema has no customer/delivery/subscription register accessible through `accounts.read`; contract drafts require `sales.read` and are not signed contracts. No proxy data, inferred client counts, payment metrics, fabricated renewals or delivery status are shown.
- Sales: own work tasks, own sales tasks, own confirmed shifts, own eligible prospect queue, own open opportunities and recorded next actions. Links only to existing guarded routes.

Each list queries up to eight rows with an exact count; a bounded list is explicitly marked. Tenant/assignee and schema validation rejects mismatched responses. Fetch/parse errors are distinct from a genuinely empty query. No privileged client, demo rows, public keys beyond existing SSR, role changes, database writes, or caching of private data.

Tests cover role selection, timezone boundaries, scoped live-query protocol (synthetic fixture only in tests), unauthorized direct paths, data failure, isolation, mobile/desktop screenshots. GitHub Actions and Vercel Preview are release checks; production is not changed by this PR.
