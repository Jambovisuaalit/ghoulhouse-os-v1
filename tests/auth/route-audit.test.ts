import { disposition, pageFiles, renderAudit, uiRoutes } from "../../scripts/ui-route-audit";
import { operationalCommercialSections } from "../../src/lib/commercial/registry";
import { workspaceRoutes } from "../../src/lib/workspace/navigation";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

test("every UI page and expanded registered route is inventoried exactly once", async () => {
  const rows = uiRoutes();
  assert.deepEqual([...new Set(rows.map((r) => r.source))].sort(), await pageFiles());
  assert.equal(rows.length, new Set(rows.map((r) => r.path)).size);
  assert.ok(rows.length > 120);
  for (const r of rows) assert.ok(r.reason.length > 0);
});
test("visible navigation cannot reintroduce incomplete or duplicate routes", () => {
  for (const route of workspaceRoutes)
    assert.ok(["visible", "contextual"].includes(disposition(route.href).disposition), route.href);
  for (const [id] of operationalCommercialSections)
    assert.ok(["visible", "contextual"].includes(disposition(`/workspace/commercial/${id}`).disposition), id);
  assert.ok(!operationalCommercialSections.some(([id]) => id.startsWith("approvals")));
  for (const path of [
    "/workspace/organization/invites",
    "/workspace/organization/pending",
    "/workspace/sales/calendar",
  ])
    assert.equal(disposition(path).disposition, "hidden_incomplete", path);
  assert.equal(disposition("/workspace/commercial/approvals").disposition, "hidden_duplicate");
  assert.equal(disposition("/workspace/sales/pipeline").canonical, "/workspace/sales/kanban");
});
test("real CRM and read-only organization capabilities are retained, not mislabeled demos", () => {
  for (const path of [
    "/workspace/crm/operations",
    "/workspace/crm/revenue",
    "/workspace/crm/research",
    "/workspace/crm/import",
    "/workspace/crm/contact-import",
    "/workspace/organization/roles",
    "/workspace/organization/permissions",
    "/workspace/organization/audit",
  ])
    assert.equal(disposition(path).disposition, "contextual", path);
  assert.equal(disposition("/portal/approvals").disposition, "disabled");
  assert.equal(disposition("/foundation").disposition, "isolated_demo");
});
test("published audit report exactly matches current route inventory", async () => {
  assert.equal(await readFile("docs/release/UI_ROUTE_AUDIT_V1.md", "utf8"), await renderAudit());
});
