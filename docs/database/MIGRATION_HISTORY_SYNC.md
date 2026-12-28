# EU migration history reconciliation

Project: twrpjexrsicaifnleewa

| Repository version | Applied remote version | Name |
|---|---|---|
| 20261225225813 | 20261226021432 | gh_os_rbac_rls_foundation_v1 |
| 20261226004501 | 20261226021439 | gh_os_database_foundation_v1 |

Both original SQL files were applied unchanged via MCP. Do not run db push until the ledger and repository versions are reconciled. Preserve original SQL bytes. Proposed approach: rename both files to remote timestamps on a reviewed branch, update all references and CI, verify clean local replay and linked dry-run. No remote ledger edits authorized by this change. Live types are captured separately from the existing isolated-test generator output; compare and reconcile generators before replacing the canonical type file.
