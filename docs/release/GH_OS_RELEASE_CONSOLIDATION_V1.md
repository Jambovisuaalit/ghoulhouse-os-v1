# GH_OS_RELEASE_CONSOLIDATION_V1

Release candidate only. Do not merge to a production branch, deploy a production
target, or apply remote migrations without separate approval.

- Production baseline: 0e30cb4b92f9c69b015c9e86e6ef448aafbc7a1d.
- PR #19 company master / CRM: 39f7ddcf15d65df2e8c5f4a8591efb81d3f247e9.
- PR #16 dashboard / CRM / commercial UI: 34a646d01e9f87cd176163d127373357241b32a4.
- The six migration chain remains unchanged; production was observed with the
  first four migrations. The older approval-guard SQL is a reference candidate,
  not a seventh migration. The final schema already contains the guard, and
  regression assertions exercise it after the complete chain.
- Workspace navigation checks permissions. Active queue counts use the guarded
  contactable-company view, not an unverified company status.
- Commercial UI remains explicitly preview-only; no fake persistence or active
  commercial terms are introduced. A separate private commercial engine reference
  was validated locally, but its source is not published to this public repository.
  Its SQLite store is not the authoritative company database. A PostgreSQL/RLS
  adapter, versioned approved terms, actual offer/PDF/contract lifecycle, and a
  fully isolated Supabase preview environment are separate release gates.
- CI tests run against disposable fixtures and must never mutate production.
- Production readiness: NO-GO until CI, protected preview and commercial end-to-end
  persistence gates pass. Personal user onboarding is outside this scope.
