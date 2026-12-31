import { type NextActionTask, nextActionSnapshot, recommendNextAction } from "../../src/lib/dashboard/next-action";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

const org = randomUUID();
const user = randomUUID();
const now = new Date("2026-12-31T12:00:00Z");
const task = (values: Partial<NextActionTask> = {}): NextActionTask => ({
  kind: "work",
  id: randomUUID(),
  organization_id: org,
  assigned_to: user,
  title: "Task",
  description: null,
  status: "open",
  due_at: null,
  priority: 3,
  prospect_id: null,
  customer_impact: 0,
  dependencies: [],
  revision: 1,
  ...values,
});
const choose = (rows: NextActionTask[]) => recommendNextAction(rows, now);

test("critical impact wins, then overdue, then unlocking work, then priority and earliest deadline", () => {
  const normal = task({ priority: 5 });
  const unlocker = task({ priority: 1 });
  const dependent = task({ dependencies: [{ kind: unlocker.kind, id: unlocker.id }] });
  const late = task({ due_at: "2026-12-30T12:00:00Z" });
  const critical = task({ customer_impact: 3, due_at: "2027-01-10T12:00:00Z" });
  assert.equal(choose([normal, unlocker, dependent, late, critical]).task?.id, critical.id);
  assert.equal(choose([normal, unlocker, dependent, late]).task?.id, late.id);
  assert.equal(choose([normal, unlocker, dependent]).task?.id, unlocker.id);
  assert.equal(choose([normal, task({ priority: 1 })]).task?.id, normal.id);
  const early = task({ due_at: "2027-01-01T12:00:00Z", priority: 5 });
  assert.equal(choose([normal, early]).task?.id, early.id);
});
test("blocked critical work never outranks an actionable prerequisite; completion changes the result", () => {
  const first = task();
  const second = task({
    kind: "sales",
    prospect_id: randomUUID(),
    customer_impact: 3,
    dependencies: [{ kind: "work", id: first.id }],
  });
  assert.equal(choose([first, second]).task?.id, first.id);
  assert.equal(choose([first, second]).unlockCount, 1);
  assert.equal(choose([{ ...first, status: "done" }, second]).task?.id, second.id);
  for (const rows of [[second], [{ ...first, status: "cancelled" as const }, second]]) {
    assert.equal(choose(rows).task, null);
    assert.equal(choose(rows).blocked, 1);
  }
});
test("multiple prerequisites, cycles and unreviewed nodes cannot produce a false ready recommendation", () => {
  const a = task();
  const b = task();
  const c = task({
    dependencies: [
      { kind: "work", id: a.id },
      { kind: "work", id: b.id },
    ],
  });
  assert.equal(choose([a, b, c]).unlockCount, 0);
  assert.equal(choose([a, { ...b, status: "done" }, c]).unlockCount, 1);
  const cyclic = [
    { ...a, dependencies: [{ kind: "work" as const, id: b.id }] },
    { ...b, dependencies: [{ kind: "work" as const, id: a.id }] },
  ];
  assert.equal(choose(cyclic).task, null);
  const unknown = task({ customer_impact: null, revision: null, dependencies: null });
  assert.equal(choose([unknown]).task, null);
  assert.equal(choose([unknown]).review?.id, unknown.id);
  assert.equal(choose([a, unknown]).unreviewed, 1);
});
test("ties are stable independent of input order and overdue uses the real instant", () => {
  const a = task();
  const b = task();
  assert.equal(choose([a, b]).task?.id, choose([b, a]).task?.id);
  const justDue = task({ due_at: now.toISOString() });
  assert.equal(choose([justDue]).overdue, false);
  assert.equal(recommendNextAction([justDue], new Date(now.getTime() + 1)).overdue, true);
  assert.equal(choose([]).activeCount, 0);
});
test("snapshot rejects cross-tenant/cross-user, duplicates, malformed dates, absent metadata and truncation", () => {
  const a = task();
  assert.equal(nextActionSnapshot([a], org, user).length, 1);
  for (const rows of [
    [{ ...a, organization_id: randomUUID() }],
    [{ ...a, assigned_to: randomUUID() }],
    [a, a],
    [{ ...a, due_at: "tomorrow" }],
    [{ ...a, dependencies: undefined }],
    [{ ...a, revision: null }],
    Array.from({ length: 1001 }, () => task()),
  ])
    assert.throws(() => nextActionSnapshot(rows, org, user));
});
