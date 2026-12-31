import { pickFocusTasks, pickNextTask, type TaskBucket } from "../../src/lib/dashboard/next-task";
import type { HomeTask } from "../../src/lib/dashboard/role-home.server";
import assert from "node:assert/strict";
import { test } from "node:test";

const org = "00000000-0000-4000-8000-000000000001";
const me = "00000000-0000-4000-8000-000000000002";
const prospect = "00000000-0000-4000-8000-000000000009";

type Period = TaskBucket["period"];
const empty = (period: Period): TaskBucket => ({ period, result: { rows: [], count: 0 } });
const unloaded = (period: Period): TaskBucket => ({ period, result: null });
const bucket = (period: Period, rows: HomeTask[], count = rows.length): TaskBucket => ({
  period,
  result: { rows, count },
});

const work = (id: string, due: string | null, priority: number, status: "open" | "in_progress" = "open"): HomeTask => ({
  id,
  organization_id: org,
  assigned_to: me,
  title: `work ${id}`,
  description: null,
  status,
  due_at: due,
  priority,
});

const sales = (id: string, due: string | null): HomeTask => ({
  id,
  organization_id: org,
  assigned_to: me,
  prospect_id: prospect,
  title: `sales ${id}`,
  status: "open",
  due_at: due,
});

test("overdue task is next even when today's task has a higher priority", () => {
  const selected = pickNextTask(
    [
      bucket("overdue", [work("a", "2026-12-30T08:00:00.000Z", 4)]),
      bucket("today", [work("b", "2026-12-31T08:00:00.000Z", 1)]),
      empty("upcoming"),
      empty("undated"),
    ],
    null,
  );
  assert.equal(selected.state, "ready");
  assert.equal(selected.next?.task.id, "a");
  assert.equal(selected.next?.period, "overdue");
  assert.equal(selected.incomplete, false);
});

test("within a period the higher priority (1) and then the earlier due date win", () => {
  const selected = pickNextTask(
    [
      empty("overdue"),
      bucket("today", [
        work("low", "2026-12-31T07:00:00.000Z", 4),
        work("late", "2026-12-31T12:00:00.000Z", 1),
        work("early", "2026-12-31T08:00:00.000Z", 1),
      ]),
      empty("upcoming"),
      empty("undated"),
    ],
    null,
  );
  assert.equal(selected.next?.task.id, "early");
});

test("scheduled work is preferred over undated work, and undated is still eligible alone", () => {
  const scheduled = pickNextTask(
    [
      empty("overdue"),
      empty("today"),
      bucket("upcoming", [work("soon", "2027-01-02T08:00:00.000Z", 5)]),
      bucket("undated", [work("someday", null, 1)]),
    ],
    null,
  );
  assert.equal(scheduled.next?.task.id, "soon");
  const undatedOnly = pickNextTask(
    [empty("overdue"), empty("today"), empty("upcoming"), bucket("undated", [work("someday", null, 1)])],
    null,
  );
  assert.equal(undatedOnly.next?.task.id, "someday");
});

test("personal sales tasks participate and are marked with their source", () => {
  const selected = pickNextTask(
    [empty("overdue"), empty("today"), empty("upcoming"), empty("undated")],
    [empty("overdue"), bucket("today", [sales("s1", "2026-12-31T09:00:00.000Z")]), empty("upcoming"), empty("undated")],
  );
  assert.equal(selected.state, "ready");
  assert.equal(selected.next?.source, "sales");
  assert.equal(selected.next?.task.id, "s1");
});

test("missing or bounded data is never reported as an empty task list", () => {
  const unavailable = pickNextTask([unloaded("overdue"), empty("today"), empty("upcoming"), empty("undated")], null);
  assert.equal(unavailable.state, "unavailable");
  assert.equal(unavailable.next, null);
  assert.equal(unavailable.incomplete, true);

  const partial = pickNextTask(
    [
      unloaded("overdue"),
      bucket("today", [work("b", "2026-12-31T08:00:00.000Z", 2)]),
      empty("upcoming"),
      empty("undated"),
    ],
    null,
  );
  assert.equal(partial.state, "ready");
  assert.equal(partial.next?.task.id, "b");
  assert.equal(partial.incomplete, true);

  const bounded = pickNextTask(
    [
      empty("overdue"),
      empty("today"),
      bucket("upcoming", [work("x", "2027-01-01T08:00:00.000Z", 3)], 12),
      empty("undated"),
    ],
    null,
  );
  assert.equal(bounded.incomplete, true);
});

test("all verified empty buckets mean there is no next task", () => {
  const selected = pickNextTask(
    [empty("overdue"), empty("today"), empty("upcoming"), empty("undated")],
    [empty("overdue"), empty("today"), empty("upcoming"), empty("undated")],
  );
  assert.equal(selected.state, "empty");
  assert.equal(selected.next, null);
  assert.equal(selected.incomplete, false);
});

test("focus keeps the two current priorities and queues the rest with a verified total", () => {
  const selection = pickFocusTasks(
    [
      bucket("overdue", [work("a", "2026-12-30T08:00:00.000Z", 2)]),
      bucket("today", [work("b", "2026-12-31T07:00:00.000Z", 1), work("c", "2026-12-31T09:00:00.000Z", 1)]),
      bucket("upcoming", [work("d", "2027-01-02T08:00:00.000Z", 5)]),
      empty("undated"),
    ],
    null,
  );
  assert.equal(selection.state, "ready");
  assert.deepEqual(
    selection.current.map((item) => item.task.id),
    ["a", "b"],
  );
  assert.deepEqual(
    selection.queued.map((item) => item.task.id),
    ["c", "d"],
  );
  assert.equal(selection.openTotal, 4);
  assert.equal(selection.incomplete, false);
});

test("focus includes personal sales tasks in the same priority order", () => {
  const selection = pickFocusTasks(
    [
      bucket("overdue", [work("a", "2026-12-30T08:00:00.000Z", 2)]),
      empty("today"),
      empty("upcoming"),
      empty("undated"),
    ],
    [bucket("today", [sales("s1", "2026-12-31T09:00:00.000Z")]), empty("overdue"), empty("upcoming"), empty("undated")],
  );
  assert.equal(selection.openTotal, 2);
  assert.deepEqual(
    selection.current.map((item) => `${item.source}:${item.task.id}`),
    ["work:a", "sales:s1"],
  );
  assert.equal(selection.queued.length, 0);
});

test("focus queue total is unknown when a bucket cannot be verified", () => {
  const selection = pickFocusTasks(
    [
      unloaded("overdue"),
      bucket("today", [work("b", "2026-12-31T08:00:00.000Z", 2)]),
      empty("upcoming"),
      empty("undated"),
    ],
    null,
  );
  assert.equal(selection.state, "ready");
  assert.equal(selection.openTotal, null);
  assert.equal(selection.incomplete, true);
  assert.equal(selection.current.length, 1);
});

test("bounded buckets keep the counted total but mark the focus provisional", () => {
  const selection = pickFocusTasks(
    [
      empty("overdue"),
      empty("today"),
      bucket("upcoming", [work("x", "2027-01-01T08:00:00.000Z", 3)], 12),
      empty("undated"),
    ],
    null,
  );
  assert.equal(selection.openTotal, 12);
  assert.equal(selection.incomplete, true);
  assert.equal(selection.current.length, 1);
  assert.equal(selection.queued.length, 0);
});

test("focus reports empty only when every bucket is verified empty", () => {
  const selection = pickFocusTasks(
    [empty("overdue"), empty("today"), empty("upcoming"), empty("undated")],
    [empty("overdue"), empty("today"), empty("upcoming"), empty("undated")],
  );
  assert.equal(selection.state, "empty");
  assert.equal(selection.current.length, 0);
  assert.equal(selection.openTotal, 0);
  assert.equal(selection.incomplete, false);
});
