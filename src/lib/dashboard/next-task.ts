import type { HomeTask, Loaded } from "./role-home.server";

export type TaskPeriod = "overdue" | "today" | "upcoming" | "undated";

export interface TaskBucket {
  period: TaskPeriod;
  result: Loaded<HomeTask>;
}

export interface NextTask {
  source: "work" | "sales";
  period: TaskPeriod;
  task: HomeTask;
}

export interface NextTaskSelection {
  state: "ready" | "empty" | "unavailable";
  next: NextTask | null;
  /** True when a bucket or row could not be verified, so the pick may change. */
  incomplete: boolean;
}

/** Focus Mode keeps two current priorities in front of the employee and queues every other open task. */
export const focusSize = 2;

export interface FocusSelection {
  state: "ready" | "empty" | "unavailable";
  /** The current priorities, highest first, at most {@link focusSize}. */
  current: NextTask[];
  /** Verified candidates after the current priorities, in the same order. */
  queued: NextTask[];
  /** Verified open count from every loaded bucket; null when a bucket could not be verified. */
  openTotal: number | null;
  incomplete: boolean;
}

// Urgency first: overdue beats today, then scheduled, then undated.
const periodOrder: Record<TaskPeriod, number> = { overdue: 0, today: 1, upcoming: 2, undated: 3 };

// Same direction as the verified queue priority: 1 is highest. Sales tasks carry no priority.
const neutralPriority = 3;

function sortKey({ period, task }: NextTask) {
  const priority = "priority" in task ? task.priority : neutralPriority;
  const due = task.due_at === null ? Number.POSITIVE_INFINITY : Date.parse(task.due_at);
  return [periodOrder[period], priority, due, task.id] as const;
}

function compare(a: NextTask, b: NextTask) {
  const left = sortKey(a);
  const right = sortKey(b);
  for (let index = 0; index < left.length; index++) {
    if (left[index] < right[index]) return -1;
    if (left[index] > right[index]) return 1;
  }
  return 0;
}

// Derived only from the caller's own already-verified buckets; never a second query or registry.
function collect(work: readonly TaskBucket[], salesTasks: readonly TaskBucket[] | null) {
  const candidates: NextTask[] = [];
  let incomplete = false;
  let openTotal: number | null = 0;
  const add = (buckets: readonly TaskBucket[] | null, source: NextTask["source"]) => {
    for (const bucket of buckets ?? []) {
      if (bucket.result === null) {
        incomplete = true;
        openTotal = null;
        continue;
      }
      if (bucket.result.count > bucket.result.rows.length) incomplete = true;
      if (openTotal !== null) openTotal += bucket.result.count;
      for (const task of bucket.result.rows) candidates.push({ source, period: bucket.period, task });
    }
  };
  add(work, "work");
  add(salesTasks, "sales");
  candidates.sort(compare);
  return { candidates, incomplete, openTotal };
}

export function pickFocusTasks(work: readonly TaskBucket[], salesTasks: readonly TaskBucket[] | null): FocusSelection {
  const { candidates, incomplete, openTotal } = collect(work, salesTasks);
  if (candidates.length === 0) {
    return { state: incomplete ? "unavailable" : "empty", current: [], queued: [], openTotal, incomplete };
  }
  return {
    state: "ready",
    current: candidates.slice(0, focusSize),
    queued: candidates.slice(focusSize),
    openTotal,
    incomplete,
  };
}

export function pickNextTask(work: readonly TaskBucket[], salesTasks: readonly TaskBucket[] | null): NextTaskSelection {
  const focus = pickFocusTasks(work, salesTasks);
  return { state: focus.state, next: focus.current[0] ?? null, incomplete: focus.incomplete };
}
