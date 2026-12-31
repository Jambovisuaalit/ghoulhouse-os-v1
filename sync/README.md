# Landing receiver candidate — NO-GO

Review with ghoulhouse-landing branch feat/os-lead-sync-v1. No automatic migration.
Only in isolated test databases, apply receiver.sql after CRM migrations as a trusted owner.
Insert exactly one verified organization UUID into landing_sync.binding(organization_id).
Give a dedicated TLS login only landing_receiver membership. Never use service_role.
The receiver writes unlinked HOLD intake only. Contact details remain in restricted raw_record.
No contact, scheduling, backfill or production activation is authorized.

Run the paired acceptance suite from Landing sync/ with OS_ROOT pointing here
(repository root). Before rollout verify actual grants, RLS, triggers, concurrent replays,
contact blocks and baseline integrity in a representative isolated environment.

## Rollback preservation check

The paired Landing sync/isolated.sh exercises preservation.sql with synthetic data.
For a restored snapshot use only a disposable offline database with outbound hooks
disabled and a verified binding. Independently reconcile the snapshot against the
approved baseline including row identity and content before testing. In the same
operator session set test.expected_rows to the verified row count, then run
preservation.sql with psql ON_ERROR_STOP enabled. It locks intake against writes,
compares all columns with EXCEPT ALL, verifies a single HOLD insert across two
deliveries and rolls back. Never run this write test in production. A matching
count alone cannot establish that an earlier historical set was preserved.
