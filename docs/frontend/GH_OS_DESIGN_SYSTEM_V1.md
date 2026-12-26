# GhoulHouse Design System V1
Status: initial implementation; QA pending.
Shared tokens and business-neutral patterns under src/components/ghoulhouse.
Use existing shadcn primitives for buttons, inputs, dialogs, selects and other interactive controls. Do not fork them.
Import tokens.css and patterns.css once in root layout. Use existing gh-os-theme boot and toggle. No new theme storage.
Tokens cover brand, semantic colors, spacing, typography scale, layout sizes, radius, motion. Preserve current Anton/Montserrat fonts pending full typography audit.
Patterns: PageHeader, KpiCard (null is unavailable, zero is zero), StatusBadge (explicit label), ViewState (empty/loading/error/forbidden), TableRegion (named keyboard-scrollable region).
No data fetching, permission checks or business logic in patterns. Forbidden state is presentation only, not authorization.
Use Finnish labels, explicit statuses, accessible names and existing server authorization. No fake production data.
QA gates: lint, typecheck, build, existing browser tests, axe both themes at 320/390/768/1024/1440/1920, keyboard and screen-reader review. Full repository inventory and route/permission review remain pending. No production release.
Next: integrate existing shell and shadcn semantic aliases, add isolated component gallery, expand filter/table/form/approval patterns after workflow review.
