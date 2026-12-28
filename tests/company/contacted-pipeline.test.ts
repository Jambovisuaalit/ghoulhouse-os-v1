import assert from "node:assert/strict";
import { test } from "node:test";
import { contactedRows } from "../../src/lib/workspace/contacted-pipeline";

const company = {
  id: "company",
  name: "Example",
  status: "HOLD",
  next_action: "Review reply",
  assigned_to: "sales",
  customer_check: "clear",
  marketing_check: "clear",
};
const task = { id: "task", prospect_id: "prospect", assigned_to: "sales", due_at: "2026-12-30T07:30:00Z" };
const prospect = { id: "prospect", company_id: "company" };
const history = {
  company_id: "company",
  kind: "history",
  channel: "email",
  note: "Gmail SENT 123",
  occurred_at: "2026-12-28T15:00:00Z",
};
const none = new Set<string>();

test("deduplicates confirmed sent email and does not create opportunities", () => {
  const rows = contactedRows([task, { ...task, id: "duplicate" }], [prospect], [company], [history], none, none);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].lastContact, history.occurred_at);
  assert.equal(rows[0].task.id, task.id);
  assert.equal("estimated_monthly_value_cents" in rows[0], false);
});
test("excludes missing evidence, non-HOLD, opt-outs, customers and already visible opportunities", () => {
  for (const c of [
    { ...company, status: "ESTO" },
    { ...company, status: "OK" },
    { ...company, marketing_check: "blocked" },
    { ...company, customer_check: "blocked" },
  ])
    assert.equal(contactedRows([task], [prospect], [c], [history], none, none).length, 0);
  assert.equal(
    contactedRows([task], [prospect], [company], [{ ...history, note: "Research only" }], none, none).length,
    0,
  );
  assert.equal(contactedRows([task], [prospect], [company], [history], new Set([company.id]), none).length, 0);
  assert.equal(contactedRows([task], [prospect], [company], [history], none, new Set([company.id])).length, 0);
  assert.equal(contactedRows([task], [], [company], [history], none, none).length, 0);
});
