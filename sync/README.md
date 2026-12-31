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
