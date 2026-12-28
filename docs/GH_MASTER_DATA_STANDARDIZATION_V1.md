# GH_MASTER_DATA_STANDARDIZATION_V1

Status: implementation baseline; not a production release. Combines GH_OS_OPERATIONAL_DATA_ACTIVATION_V1 with master data standardization.

## Canonical infrastructure
GitHub Jambovisuaalit/ghoulhouse-os-v1; baseline fa43000c6fa666d498499090ffbf1543a90eb90d; Supabase twrpjexrsicaifnleewa; Vercel ghoulhouse-os-v1; www.ghoulhouse.app.

## Commercial baseline (business terms confirmed 2026-12-25)
Growth Pilot: EUR 750/month excluding VAT, minimum 3 months, EUR 2250 minimum net contract value; 12 contents per 30 days; campaign page included; advance billing, 7-day payment term; continues indefinitely after minimum term with one-month notice or separately agreed longer fixed term. Phase 1: renovation, Uusimaa, 2–10 employees, projects above EUR 3000. HVAC/electrical phase 2 locked. No activation of legacy pricing or unconfirmed service inclusions. VAT rate must be verified before release.

## Existing persistence mapping
commercial_catalog_versions -> versioned terms; commercial_products -> catalog_id, code, name, description, unit, net_unit_cents=75000, tax_basis_points (verify); commercial_catalog_releases -> explicit authorized approval; commercial_offers -> immutable snapshot and totals; commercial_offer_approvals -> approval evidence; commercial_contract_drafts -> contract snapshot. Use existing authorization paths, never fabricate approved_by or bypass RLS. CRM contacts -> existing company_id and organization_id; deduplicate by verified company identity and contact evidence. Unknown customer/contact/marketing checks remain blocked.

## Gates
P0: inspect existing repository implementation and RPC/constraints; prepare idempotent catalog draft via existing authorized path; verify no duplicate active version; approve separately through existing release mechanism. Recover contacts from verified sources; do not invent contacts. Test authorized and unauthorized CRUD, cross-organization access, offer snapshot immutability, 3-month total 225000 cents, PDF and contract generation. Test 13 modules in protected Preview. No production migration, main merge, new paid infrastructure or production data writes without approval. Preserve existing contracts.

## Pending master data decisions
Legal name capitalization, Instagram handle, Pinterest structure, GBP inclusion, free assessment scope, visiting address, asset naming. Do not treat proposals as approved. Maintain one canonical version per approved definition.

## Acceptance
One approved active catalog version; zero conflicting active prices; verified contact provenance; 13/13 modules tested; positive and negative RBAC/RLS tests; report PASS/FAIL/BLOCKED with evidence.
