import { z } from "zod";

export const taskKind = z.enum(["work", "sales"]);
export const dependency = z.object({ kind: taskKind, id: z.guid() });
export const nextActionRow = z
  .object({
    kind: taskKind,
    id: z.guid(),
    organization_id: z.uuid(),
    assigned_to: z.uuid(),
    title: z.string().trim().min(1).max(200),
    description: z.string().nullable(),
    status: z.enum(["open", "in_progress", "done", "cancelled"]),
    due_at: z.iso.datetime({ offset: true }).nullable(),
    priority: z.number().int().min(1).max(5),
    prospect_id: z.uuid().nullable(),
    customer_impact: z.number().int().min(0).max(3).nullable(),
    dependencies: z.array(dependency).max(20).nullable(),
    revision: z.number().int().positive().nullable(),
  })
  .refine((row) => (row.revision === null) === (row.dependencies === null))
  .refine((row) => row.kind !== "sales" || row.prospect_id !== null);
export type NextActionTask = z.infer<typeof nextActionRow>;
export const taskKey = (task: { kind: string; id: string }) => `${task.kind}:${task.id.toLowerCase()}`;
export const impactLabels = ["Ei suoraa asiakasvaikutusta", "Vähäinen", "Merkittävä", "Kriittinen"] as const;
export const activeTask = (task: NextActionTask) => task.status === "open" || task.status === "in_progress";

export function nextActionSnapshot(input: unknown, org: string, user: string) {
  const rows = z.array(nextActionRow).max(1000).parse(input);
  const keys = new Set(rows.map(taskKey));
  if (keys.size !== rows.length || rows.some((row) => row.organization_id !== org || row.assigned_to !== user)) {
    throw Error("Invalid task scope");
  }
  return rows;
}

// Pure, deterministic lexicographic policy, not an opaque weighted/AI score.
export function recommendNextAction(rows: readonly NextActionTask[], now: Date) {
  const instant = now.getTime();
  if (!Number.isFinite(instant)) throw Error("Invalid ranking time");
  const nodes = new Map(rows.map((row) => [taskKey(row), row]));
  const active = rows.filter(activeTask);
  const reviewed = active.filter((row) => row.revision !== null);
  const ready = reviewed.filter((row) =>
    row.dependencies?.every((edge) => nodes.get(taskKey(edge))?.status === "done"),
  );
  const unlockCounts = new Map<string, number>();
  for (const other of reviewed) {
    const pending = other.dependencies?.filter((edge) => nodes.get(taskKey(edge))?.status !== "done") ?? [];
    if (pending.length === 1) {
      const key = taskKey(pending[0]);
      unlockCounts.set(key, (unlockCounts.get(key) ?? 0) + 1);
    }
  }
  const unlocks = (row: NextActionTask) => unlockCounts.get(taskKey(row)) ?? 0;
  const due = (row: NextActionTask) => (row.due_at === null ? Number.POSITIVE_INFINITY : Date.parse(row.due_at));
  const overdue = (row: NextActionTask) => due(row) < instant;
  const compare = (a: NextActionTask, b: NextActionTask) =>
    Number(b.customer_impact === 3) - Number(a.customer_impact === 3) ||
    Number(overdue(b)) - Number(overdue(a)) ||
    unlocks(b) - unlocks(a) ||
    b.priority - a.priority ||
    // Among equal priorities use the earliest actual deadline; Infinity-Infinity
    // yields NaN, which intentionally falls through to the stable identifier.
    due(a) - due(b) ||
    taskKey(a).localeCompare(taskKey(b), "en");
  const task = [...ready].sort(compare)[0] ?? null;
  const unreviewed = active.filter((row) => row.revision === null).sort(compare);
  return {
    task,
    review: unreviewed[0] ?? null,
    blocked: reviewed.length - ready.length,
    unreviewed: unreviewed.length,
    activeCount: active.length,
    unlockCount: task ? unlocks(task) : 0,
    overdue: task ? overdue(task) : false,
    evaluatedAt: now.toISOString(),
  };
}
