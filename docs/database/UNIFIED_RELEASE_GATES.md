# Unified release gates

PR #8 consolidates PR #1–#7. Merge parents: 470776872b4d5bdba75986e18d806696bcb20551 and 7224054811d2d8df48f8d204d2b3d076006e6049. Shared foundation ff5b9f10d296d68555029b864e7e220054ab7fb9. Three-way blob comparison found no overlapping divergent paths. Both applied migration blobs preserved at remote ledger versions 20261226021432 and 20261226021439.

Mandatory gates: combined CI success; full npm check; verify all migration references and canonical type generation; local real Supabase Auth/PostgREST tests (no production credentials); CLI-created third migration and clean replay; browser regression; production linked dry-run read-only; verify backup/restore, EU data processing, environment mapping and operator approval. Candidate remains outside migration directory until validated. No main merge, production migration, user activation or Vercel changes without separate approval. Existing PRs remain open. NO-GO until all gates evidenced.
