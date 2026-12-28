# Customer portal — independent authorization QA

Run in the existing repository. Test credentials and records are generated locally; the RLS test uses a disposable in-memory PostgreSQL database and captured production migration statements (28 Dec 2026), not a connection to customer records.

- `node --import tsx --test tests/auth/customer-portal-sign-in.test.ts`: valid/incomplete and completed customer sign-in, missing/ambiguous access, provider/data failure, anonymous/unconfirmed identities, cross-origin and invalid credentials.
- `node scripts/customer-portal-rls-test.mjs`: 37 boundary and skip-state assertions using actual portal DDL and policies; tests same-organization cross-company and cross-organization isolation, anonymous/pending/revoked access, entitlement self-grant denial, onboarding write isolation, and distinct skip/completion state.
- `supabase/candidates/GH_PORTAL_ONBOARDING_SKIP_GRANT_V1.sql`: minimal candidate grant for the existing `skipped_at` column. Without it, the backend sends `skipped_at` even when null and PostgreSQL denies INSERT/UPDATE. Verify against the current catalog before applying. This candidate does not grant any customer access or change RLS.

The portal release gate must remain closed until the complete feature branch's build and authenticated desktop/mobile E2E pass. Customer activation is a separate verified access step.
