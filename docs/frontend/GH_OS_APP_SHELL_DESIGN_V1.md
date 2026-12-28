# GH_OS_APP_SHELL_DESIGN_V1
Status: PARTIAL_IMPLEMENTATION — QA_PENDING.
Foundation preview shell updated: 256/72 sidebar tokens, 64 topbar, independent desktop scrolling, tablet rail, mobile menu, optional context panel, grouped navigation, active anchor, module breadcrumb and native dialog command search (Ctrl/Cmd+K).
Registry separates existing preview anchors from operational routes. Operational registry deliberately empty until route inventory and authenticated SSR organization context verified. Server helper checks each registered permission with requirePermission; not wired to live session. No claim of operational RBAC integration.
No fake organization selector, profile, quick-create, notifications, or settings actions. Nested operational menus pending actual routes. Preview search is navigation only, not global business data search.
Existing foundation shell remains scoped to /foundation; migration to shared authenticated application layout pending.
QA: lint, typecheck, build, browser and axe not run. Verify existing anchor targets, mobile focus, tablet breakpoint transitions, keyboard dialog, both themes, overflow, optional panel and permission denial. Existing browser tests may need breakpoint and sidebar width expectation updates. No production deployment or database changes.
