# GH_OS_MOBILE_FIRST_WORKSPACE_V3

Scope: existing authenticated Next.js workspace, based on the actual mobile screenshots. No new app, new design tokens, external dependencies, database changes or permission expansion. CRM and sales are business tasks, not navigation categories to browse.

## Design moves
- Compact mobile header: one menu, brand, search, notifications, profile. Theme moved into profile menu. No overlapping page title.
- Four permission-filtered bottom shortcuts: home, tasks, companies, pipeline. Full menu still gives every authorized route, as before. Desktop retains its sidebar and command palette, creation actions grouped in one toolbar control.
- Page header/content hierarchy: one title, contextual primary action, compact CRM tabs; lower-priority views under More. CRM overview leads with work, then real sourced KPIs.
- Registry presents the same authorized records as a native desktop table or a semantic mobile card list. No duplicated record or query; same fields, source, paging, filters and details routes.
- Task overview shows counts, nonempty groups and task actions directly; missing data remains an error, not zero. Calendar-day buckets align with role home. Successful task completion returns to tasks instead of another screen. Existing same-origin, tenant, assignee, RLS and approval checks continue to apply.
- Production diagnosis: 10 valid PostgreSQL UUID task IDs are not strict RFC UUID versions; the frontend's strict validation dropped the entire management task list. Use GUID validation for the task record ID only, retain strict tenant/user/prospect checks. Test fixture includes legacy-shaped ID and cross-user visibility checks. No change to existing IDs or rows.

Design references: no external reference claimed. Mobbin MCP requires a paid plan. Upgrade at https://mobbin.com/pricing?utm_source=chatgpt&utm_medium=ai-assistant&utm_source_platform=mcp to continue. No purchase made. The design is based on the user's actual screenshots and existing brand/system.

## Release boundaries
UI changes affect workspace; customer portal and auth primitives unchanged. Do not equate synthetic UI screenshots with authenticated production data. No production publication from this branch without separate approval. Unconnected business modules, commercial query-based success feedback, and schema reconciliation remain separate work.
