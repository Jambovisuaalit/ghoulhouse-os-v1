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
export function pickNextTask(work: readonly TaskBucket[], salesTasks: readonly TaskBucket[] | null): NextTaskSelection {
  const candidates: NextTask[] = [];
  let incomplete = false;
  const collect = (buckets: readonly TaskBucket[] | null, source: NextTask["source"]) => {
    for (const bucket of buckets ?? []) {
      if (bucket.result === null) {
        incomplete = true;
        continue;
      }
      if (bucket.result.count > bucket.result.rows.length) incomplete = true;
      for (const task of bucket.result.rows) candidates.push({ source, period: bucket.period, task });
    }
  };
  collect(work, "work");
  collect(salesTasks, "sales");
  if (candidates.length === 0) {
    return { state: incomplete ? "unavailable" : "empty", next: null, incomplete };
  }
  candidates.sort(compare);
  return { state: "ready", next: candidates[0], incomplete };
}
