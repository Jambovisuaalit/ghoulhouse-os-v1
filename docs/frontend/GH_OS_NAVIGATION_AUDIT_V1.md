# GH_OS_NAVIGATION_AUDIT_V1

Audit date: 2026-12-28. Baseline: production of ghoulhouse.app, GitHub Jambovisuaalit/ghoulhouse-os-v1 commit a6e621708dd7b9f63291dd70ed0d06acaa8eec37, branch feature/gh-master-data-standardization-v1. Main was independently observed at e6b33d97bff7659ea63179b5e31bd8fe43f91276, not the live revision. This narrowly scoped change must not be used to replace production with main or bypass pending release consolidation.

## Decision and scope

Reviewed all 33 App Router page files, their dynamic-section registries, Next redirects, portal/auth gates, primary desktop/mobile menu, command palette, module tabs and workspace shortcuts. Registry entries are not evidence of live integration. Only views with implemented scoped data retrieval, real operations, or necessary authentication/settings remain navigable. Actual production records and each user's live permission set are outside this source audit.

Primary registered navigation routes: 19 → 11 (−8; −42.1% for a fully permitted user). Desktop, mobile and command palette receive the same filtered permission-aware routes. Personal profile, logout, organization switching, search, notifications and quick actions remain. No permissions are added. No API routes, persistence code, database tables/views/migrations or RLS policies are removed or changed. Hidden routes retain existing direct-URL behavior and access checks. Hiding an entry is not a security gate.

## Newly excluded navigation targets

Prefixes below are exact. Each listed suffix is a retained route, not a deletion.

| Prefix | Hidden suffixes | Count | Source-based reason |
|---|---|---:|---|
| /workspace/accounts/ | overview, customers, onboarding, risks, renewals, feedback | 6 | Account page states customer source disconnected; static checklist/empty tables. |
| /workspace/projects/ | overview, list, create, kanban, tasks, timeline, milestones, deliveries, materials, history | 10 | No live data, project creation disabled. |
| /workspace/production/ | overview, queue, workcard, calendar, capacity, quality, approvals, publishing, history | 9 | Workcards and dates are UI skeletons; no publication/approval data. |
| /workspace/assets/ | grid, list, folders, upload, preview, versions, brand, permissions, archive | 9 | No authorized material store; upload only selects local files, server upload disabled. |
| /workspace/finance/ | overview, invoices, invoice, payments, receivables, overdue, expenses, commissions, profitability, budget, netvisor | 11 | Verified source not connected, Netvisor sync disabled, no validated commission rules. |
| /workspace/hr/ | overview, employees, employee, contracts, shifts, time, onboarding, goals, documents | 9 | HR source not connected; shift calendar has dates but no actual shifts. |
| /workspace/reports/ | ceo, sales, prospecting, accounts, production, finance, kpi, exports | 8 | No verified series; export disabled. |
| /workspace/admin/ | health, integrations, automations, jobs, logs, security, releases, features | 8 | No verified telemetry; integration checks and feature changes disabled. |
| /workspace/dashboard/ | management, sales, accounts, production, finance, hr, technical | 7 | All cards say unavailable. Removed their shortcut grid from the real workspace. |
| /workspace/sales/ | overview, queue, pipeline, contact, discovery, calendar, followups, targets, lost | 9 | Overview/generic views and disabled forms duplicate real workspace/CRM workflows; queue redirects to CRM queue and pipeline renders the same PipelineView as kanban. |
| /workspace/commercial/ | product, services, prices, templates, preview, compare, approvals, contract | 8 | Shared PersistentCommercial branches duplicate the canonical catalogue, offers and contracts. Existing offer PDF, version history, approval and contract-draft forms remain in canonical views. |
| /workspace/organization/ | invites, pending | 2 | Only pending-state text; no active administrative operations. |
| /foundation | (page) | 1 | Design-only prototype. Generic not-found navigation now returns to the real workspace instead. |
| **Total** | | **97** | Targets excluded from primary/secondary navigation and workspace shortcuts; some only had links on legacy pages. |

The old /dashboard/*, /chat/* and /mail/* redirects still resolve to the direct-access foundation preview; no active workspace link advertises these historical aliases.

## Retained operational routes

- Primary: /workspace, /workspace/search, /workspace/tasks; /workspace/crm/companies, /workspace/crm/contacts, /workspace/crm/queue; /workspace/sales/kanban; /workspace/commercial/offers, /workspace/commercial/contracts; /workspace/organization/members; /workspace/settings.
- CRM tabs: /workspace/crm/overview, /queue, /companies, /research, /suppression, /contacts, /create, /import and /duplicates (existing write checks unchanged). Company profile /workspace/crm/company, research/sales workflow /workspace/crm/revenue, and related record details remain reachable. CRM overview has unique counts and is not a dummy dashboard.
- Commercial tabs: /workspace/commercial/catalog, /offers, /generator, /contracts. Catalogue includes prices, terms, product list and manager release; offer register contains versions, PDF, approval and contract-draft actions. A contract draft is not represented as a signed contract.
- Organization tabs: /workspace/organization/overview, /members, /roles, /permissions, /audit. Members' details /workspace/organization/member/[id] remain. Roles and permissions are implemented as reads, not edits.
- Profile and settings: /workspace/profile and /workspace/settings. Search, navigation shortcuts, and notifications use existing working CRM paths.
- Auth: /login, /auth/login (alias), /auth/activate (alias), /auth/change-password, /auth/forgot-password, /auth/invite, /auth/pending, /auth/reset-password, /auth/select-organization. Root / redirects to /workspace. Auth callbacks, sign-in/out, mutation endpoints and /403 and /404 unchanged.
- Already undiscoverable: /workspace/academy/overview and /trainer (trainer access denied); /portal and /portal/{services,projects,content,approvals,calendar,upload,contracts,reports,support,profile}. Portal access is already gated at both proxy and layout; leave closed.

## Reactivation

Activate one module at a time after a verified organization-scoped data source, live read/write acceptance test (where applicable), permission isolation and empty/error/loading-state verification. Add only its canonical entry; preserve old URLs for historical use. Do not equate empty production data with an incomplete interface.

## Validation

- Local TypeScript (`tsc --noEmit --incremental false`): passed.
- Local Next.js production build (`next build --webpack`): passed.
- Navigation/search/RBAC unit tests: 7/7 passed, using the existing local protocol fixture.
- Authenticated HTTP route matrix, built application + isolated fixture: 123/123 checked paths passed. Two pre-existing streaming redirects (sales queue alias, academy trainer gate) were verified by their meta-refresh target and target response rather than treating initial HTTP 200 as permission grant.
- Server-rendered main menu and workspace shortcut links, commercial/organization/sales section links: passed. All 11 customer portal URLs returned 404; permission revocation rechecked on four direct URLs.
- Biome error-level check of changed TS/TSX files and git diff --check: passed.
- Playwright browser E2E was attempted but could not start because the Chromium executable was missing in the environment. Desktop/mobile click behavior, command palette interaction and visual QA remain a release gate. The regression test is included for a browser-capable CI runner.
- No production database or real user session was used for verification. Production deployment is not part of this change.
