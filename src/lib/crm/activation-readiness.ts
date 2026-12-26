import { z } from "zod";

import { businessIdSchema } from "./production";

const proof = z
  .object({
    sourceRef: z.string().trim().min(1).max(500),
    checkedAt: z.iso.datetime(),
    validUntil: z.iso.datetime(),
    reviewerId: z.uuid(),
  })
  .strict();
const evidence = z
  .object({
    organizationId: z.uuid(),
    companyId: z.uuid(),
    businessId: businessIdSchema,
    industry: z.enum(["remodeling", "other", "unknown"]),
    uusimaa: z.boolean(),
    employees: z.number().int().nonnegative(),
    typicalProjectOver3000: z.boolean(),
    decisionMakerIdentified: z.boolean(),
    contactDetailsVerified: z.boolean(),
    eligibility: z.enum(["CLEAR", "HOLD", "BLOCKED", "UNKNOWN"]),
    companyRevision: z.number().int().positive(),
    approvalRevision: z.number().int().positive(),
    approvalDecision: z.enum(["APPROVED", "HOLD", "BLOCKED", "UNKNOWN"]),
    ownerId: z.uuid(),
    ownerActive: z.boolean(),
    ownerHasSalesPermission: z.boolean(),
    approverActive: z.boolean(),
    approverHasManagementPermission: z.boolean(),
    proofs: z
      .object({
        identity: proof,
        icp: proof,
        decisionMaker: proof,
        contacts: proof,
        history: proof,
        suppression: proof,
        approval: proof,
      })
      .strict(),
  })
  .strict();
export type ActivationEvidence = z.infer<typeof evidence>;
export type ReadinessIssue =
  | "INVALID_EVIDENCE"
  | "FOREIGN_ORGANIZATION"
  | "OUTSIDE_ICP"
  | "CONTACT_UNVERIFIED"
  | "NOT_CLEAR"
  | "OWNER_UNVERIFIED"
  | "APPROVAL_UNVERIFIED"
  | "STALE_APPROVAL"
  | "EXPIRED_OR_FUTURE_PROOF"
  | "DUPLICATE_COMPANY";

// OFFLINE preparation only. Caller-supplied DTOs are never a replacement for
// provider identity, current DB evidence, gh_crm_ready or mutation authorization.
// No source/contact text or credentials are returned. No default freshness policy:
// the verified source must explicitly supply expiry for each piece of evidence.
export function prepareActivationQueue(input: unknown, organizationId: string, now: Date) {
  z.uuid().parse(organizationId);
  const timestamp = now.getTime();
  if (!Number.isFinite(timestamp)) throw new RangeError("Invalid reference time");
  const records = z.array(z.unknown()).max(5000).parse(input);
  const parsed = records.map((record) => evidence.safeParse(record));
  const ids = new Map<string, number>();
  const businessIds = new Map<string, number>();
  for (const item of parsed)
    if (item.success && item.data.organizationId === organizationId) {
      ids.set(item.data.companyId, (ids.get(item.data.companyId) ?? 0) + 1);
      businessIds.set(item.data.businessId, (businessIds.get(item.data.businessId) ?? 0) + 1);
    }
  const outcomes = parsed.map((item, index) => {
    const issues: ReadinessIssue[] = [];
    if (!item.success) return { row: index + 1, issues: ["INVALID_EVIDENCE"] as ReadinessIssue[] };
    const r = item.data;
    if (r.organizationId !== organizationId) issues.push("FOREIGN_ORGANIZATION");
    if (r.industry !== "remodeling" || !r.uusimaa || r.employees < 2 || r.employees > 10 || !r.typicalProjectOver3000)
      issues.push("OUTSIDE_ICP");
    if (!r.decisionMakerIdentified || !r.contactDetailsVerified) issues.push("CONTACT_UNVERIFIED");
    if (r.eligibility !== "CLEAR") issues.push("NOT_CLEAR");
    if (!r.ownerActive || !r.ownerHasSalesPermission) issues.push("OWNER_UNVERIFIED");
    if (r.approvalDecision !== "APPROVED" || !r.approverActive || !r.approverHasManagementPermission)
      issues.push("APPROVAL_UNVERIFIED");
    if (r.companyRevision !== r.approvalRevision) issues.push("STALE_APPROVAL");
    const approvalTime = Date.parse(r.proofs.approval.checkedAt);
    for (const [kind, p] of Object.entries(r.proofs)) {
      const checked = Date.parse(p.checkedAt),
        until = Date.parse(p.validUntil);
      if (checked > timestamp || until <= timestamp || until <= checked) issues.push("EXPIRED_OR_FUTURE_PROOF");
      if (kind !== "approval" && checked > approvalTime) issues.push("STALE_APPROVAL");
    }
    if ((ids.get(r.companyId) ?? 0) > 1 || (businessIds.get(r.businessId) ?? 0) > 1) issues.push("DUPLICATE_COMPANY");
    return { row: index + 1, issues: [...new Set(issues)] };
  });
  const eligibleRows = outcomes.filter((r) => r.issues.length === 0).map((r) => r.row);
  return {
    mode: "OFFLINE_PREPARATION_NOT_AUTHORIZATION" as const,
    received: records.length,
    eligibleCount: eligibleRows.length,
    requiredCount: 20,
    ready: eligibleRows.length >= 20,
    selectedRows: eligibleRows.slice(0, 20),
    blockedRows: outcomes.filter((r) => r.issues.length > 0),
  };
}
