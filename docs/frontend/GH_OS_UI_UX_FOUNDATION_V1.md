# GH_OS_UI_UX_FOUNDATION_V1
Status: PROPOSED — partial source audit, implementation blocked pending review.
Base: feat/unified-release-candidate-v1; target: feat/frontend-design-system-v1.

## Evidence and gaps
Compared main to base: 22 commits ahead, 0 behind at inspection. Read foundation page, sections, workspace-shell, components, CSS, package.json, authorization.ts and FRONTEND_SHELL_FINISH_V1.md. Not a complete repository inventory or fresh browser test.
- P0: 13 modules are preview cards on one page, anchor navigation, no operational workflows in inspected shell.
- P0: navigation maps static sections without permission filtering; role-specific dashboards absent in inspected shell. This does not establish an authorization vulnerability.
- P1: search is module-name only; Panel/Status are minimal; data loading/empty/error states and grouped navigation needed.
- Preserve existing theme sync, responsive navigation, keyboard focus, icons, legacy anchors, test scripts and server-side fail-closed authorization. Historical QA is not a new test result.
- Before implementation inventory all app routes, layouts, shared components, fixtures, styles, permissions and tests; capture baseline screenshots and CI at exact SHA.

## Design direction
Enterprise operational workspace, Finnish UI, dense but legible, no decorative gradients. Ink #111111, Signal Red #C9282D, Ghost #F7F4EF, Bone #E6DFD5; white surface. Semantic success #15803D, warning #B45309, danger #B91C1C, info #1D4ED8; validate foreground/background pairs in both themes. Proposed Geist for operational text, Anton for brand. Type 12 metadata, 13 table, 14 body, 16 card, 20 section, 28 page, 28–32 KPI. Spacing 4/8/12/16/24/32/48; radius 6 controls, 8 cards. Sidebar 248/64, topbar 64, table rows 40–44, touch targets 44. Motion 100–150ms and reduced-motion support.

## Information architecture (proposed routes, reconcile with existing routes first)
- Työtila: Työpöytä /workspace, Omat tehtävät as subview.
- Myynti ja kasvu: Myynti ja CRM /sales, Markkinointi /marketing.
- Asiakastoimitukset: Asiakkuudet /accounts, Tuotanto /production.
- Hallinto: Talous /finance, Henkilöstö /hr, Koulutus /academy, Raportointi /reports, Dokumentit /documents, Juridiikka ja vaatimustenmukaisuus /compliance.
- Teknologia: AI ja automaatiot /automations, Järjestelmänhallinta /settings.
Keep /foundation preview and legacy links until migration validated. Navigation registry with stable IDs, label, route, icon, group, required permission and availability. Unmapped permissions fail closed; do not invent grants.

## Roles and flows
Management: dashboard → exception → detail → decision.
Sales: queue → prospect → eligibility/history → contact → qualification → approved offer → handoff.
Accounts: customer → contract → delivery status → next action.
Production: queue → task → material → review → delivery.
Finance: receivables → invoice → payment status → action.
HR: employee → contract → hours → approval.
Technical: system status → logs → remediation → verification; no implicit HR/finance access.
Multi-role users derive views from verified organization permissions. Never trust client role or organization claims. Server checks and RLS remain mandatory. No fake KPI or data.

## Layout and components
AppShell, Sidebar, Topbar, Breadcrumbs, MobileNavigation; page templates DashboardPage, ListPage, DetailPage, KanbanPage, FormPage, ReportPage, SettingsPage, ApprovalPage. Shared PageHeader, DataTable, FilterBar, DetailPanel, ActivityTimeline, KpiCard, ApprovalPanel, LoadingState, EmptyState, ErrorState, PermissionDenied. Reuse existing shadcn primitives and avoid duplicate wrappers. Page order: breadcrumbs, title/primary action, tabs, filters, content, pagination. One primary action; preserve filters and return navigation; explicit save/error feedback; destructive actions confirmed. No new business logic or database changes in design-system phase.
States: default, hover, focus, active, disabled, pending, error, empty, forbidden. Finnish terminology and fi-FI dates/numbers; distinguish unavailable data from zero.

## Responsive and accessibility
320–639 single column; 640–1023 up to two columns with menu; 1024+ sidebar; 1440+ wider grids. Test 320,390,768,1024,1440,1920 and both themes. No page-level horizontal overflow; contained table scrolling. WCAG 2.2 AA target: normal text 4.5:1, large text and relevant non-text contrast 3:1, keyboard, visible unobscured focus, labels, error association, status announcements, 200% zoom and 320 CSS px reflow, reduced motion. Manual screen reader and keyboard tests in addition to axe.

## Delivery gates
1. Complete route/component inventory and exact-SHA baseline.
2. Approve IA, typography, tokens and permission mapping.
3. Implement tokens and shell only; preserve existing routes and behavior.
4. Implement reusable patterns with isolated clearly labeled fixtures.
5. Pilot sales workflow only after approved data and commercial requirements.
6. Run lint/check/typecheck/build, existing browser scripts, axe, responsive and authorization regressions; test direct URL and cross-tenant denial.
7. Draft PR and preview review; no main merge, migration or production deploy in this task.
Proposed usability targets: 3 clicks or fewer from sales dashboard to contact logging; 30% faster median task completion versus measured baseline; zero critical accessibility findings and zero unauthorized data exposure. Targets not measured yet.
