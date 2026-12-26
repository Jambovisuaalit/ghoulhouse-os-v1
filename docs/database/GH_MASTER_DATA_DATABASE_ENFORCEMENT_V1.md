# GH_MASTER_DATA_DATABASE_ENFORCEMENT_V1

## Scope and invariants

- Existing commercial RPCs retain their signatures and authorization checks. New
  offers must reference the one approved active version **per organization and
  catalog code**. Old offers and their immutable snapshots remain linked to
  their original release. An identical request ID is a retry, not a new offer.
- Growth Pilot uses canonical catalog code `GROWTH_PILOT` and one
  positive-priced product per version. The three-month bundle code
  `GROWTH_PILOT_3KK` with unit `3 kk pilotti` requires at least one unit;
  an explicitly approved future `GROWTH_PILOT_MONTHLY` with unit `kk` or
  `month` requires at least three units. One line only. Known normalized aliases are rejected
  on release. No price, customer data or approval identity is seeded.
- Only a user with the existing management write permission may release a
  catalog. The release and active pointer are atomic; activation is monotonic.
  The pointer is private, with RLS and no direct API grants. Offers take a
  shared lock on it, so they cannot race past a committed activation.
- Upgrade backfills the highest previously approved version per catalog code.
  This deliberately assumes highest approved version is the intended active
  version. Invalid active legacy content aborts the transaction; no existing
  history is edited to fix it. A catalog with no approved releases has no
  active version until management approves one.

## Verification and release gates

Local disposable PostgreSQL (PGlite) tests apply the entire reviewed manifest.
The commercial SQL regression suite exercises authorization, tenant isolation,
draft and stale catalog rejection, invalid monthly products, minimum term,
price tampering, atomic rollback, active uniqueness, snapshots, and retries.
The commercial application tests additionally exercise an upgrade with existing
historical offers/approvals/contracts, and the CI workflow runs the migration
chain and SQL regressions on disposable PostgreSQL 17.

Before any approved production deployment:

1. Verify the actual migration history against the repository and secure a
   backup/restore point. Resolve any incompatible legacy catalog codes, units
   or products through explicit management decisions, not automatic rewrites.
2. Run the exact chain in an isolated compatible Supabase environment. Confirm
   preview credentials target that environment, not production. Run authenticated
   management and seller E2E and concurrent activation/offer tests.
3. Pause and drain commercial writes (including existing RPC invocations) for
   the migration window. Apply the reviewed migration transaction only after
   explicit approval. Check active-pointer uniqueness and the original
   offer/approval/contract counts and snapshots. Preserve existing grants.
4. A separate management approval is needed for any initial or replacement
   price list. Verify one canonical approved active Growth Pilot release and
   zero new offers referencing other versions. Do not remove historical releases.

No production migration, merge, or production promotion is part of this PR.
