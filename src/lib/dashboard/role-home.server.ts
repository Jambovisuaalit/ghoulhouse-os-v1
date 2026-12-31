import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { type Permission, requirePermission } from "@/lib/auth/authorization.server";
import { ownProfile } from "@/lib/workspace/context";
import type { workspaceContext } from "@/lib/workspace/server";

import { loadManagementOverview } from "./management-overview";
import {
  helsinkiDay,
  helsinkiWeekWindow,
  helsinkiWorkWindow,
  isFocusedOperations,
  permittedRoleHomes,
  type RoleHome,
} from "./role-home";
import { completionColumns, type TaskCompletionMode, taskCompletionMode } from "./task-completion";

type Context = Awaited<ReturnType<typeof workspaceContext>>;
type Day = ReturnType<typeof helsinkiDay>;
type Period = "overdue" | "today" | "upcoming" | "undated";
const periods: readonly Period[] = ["overdue", "today", "upcoming", "undated"];
const limit = 8;
const staffLimit = 50;
const timestamp = z.string().refine((value) => Number.isFinite(Date.parse(value)));
const scope = z.object({ id: z.uuid(), organization_id: z.uuid(), assigned_to: z.uuid() });
const workRow = scope.extend({
  title: z.string(),
  description: z.string().nullable(),
  status: z.enum(["open", "in_progress"]),
  due_at: timestamp.nullable(),
  priority: z.number().int().min(1).max(5),
});
const completedWorkRow = scope.extend({
  title: z.string(),
  status: z.literal("done"),
  completed_at: timestamp.nullable(),
  completion_outcome: z.string().nullable().optional(),
  completion_evidence: z.string().nullable().optional(),
});
const salesRow = scope.extend({
  id: z.guid(),
  prospect_id: z.uuid(),
  title: z.string(),
  status: z.literal("open"),
  due_at: timestamp.nullable(),
});
const shiftRow = scope.extend({
  label: z.string(),
  starts_at: timestamp,
  ends_at: timestamp,
  status: z.enum(["draft", "confirmed"]),
  notes: z.string().nullable(),
});
const calendarDate = z.iso.date();
const targetRow = scope.extend({
  assigned_to: z.uuid().nullable(),
  metric_code: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
  metric_unit: z.string(),
  period_start: calendarDate,
  period_end: calendarDate,
  target_value: z
    .union([z.number(), z.string().regex(/^\d+(?:\.\d+)?$/)])
    .transform(Number)
    .pipe(z.number().positive()),
});
const opportunity = scope.extend({
  prospect_id: z.uuid(),
  title: z.string(),
  estimated_monthly_value_cents: z.number().int().nonnegative().nullable(),
  next_action: z.string().nullable(),
});
const contactable = scope.extend({ name: z.string(), next_action: z.string().nullable() });
export type HomeTask = z.infer<typeof workRow> | z.infer<typeof salesRow>;
export type Loaded<T> = { rows: T[]; count: number } | null;

type ScopedRow = Omit<z.infer<typeof scope>, "assigned_to"> & { assigned_to: string | null };
type Result = { data: unknown; error: unknown; count: number | null };

// Never turn a failed or mismatched response into a zero. Validate tenant and assignment defensively.
async function scopedList<T extends ScopedRow>(
  query: PromiseLike<Result>,
  schema: z.ZodType<T>,
  org: string,
  assignee?: string,
  rowLimit = limit,
): Promise<Loaded<T>> {
  try {
    const result = await query;
    if (result.error || result.count === null || !Number.isSafeInteger(result.count) || result.count < 0) return null;
    const rows = z.array(schema).parse(result.data);
    if (rows.length !== Math.min(result.count, rowLimit)) return null;
    if (new Set(rows.map((row) => row.id)).size !== rows.length) return null;
    if (rows.some((row) => row.organization_id !== org || (assignee && row.assigned_to !== assignee))) return null;
    return { rows, count: result.count };
  } catch {
    return null;
  }
}

function matchesPeriod(due: string | null, period: Period, day: Day) {
  if (due === null) return period === "undated";
  const time = Date.parse(due);
  const start = Date.parse(day.start);
  const end = Date.parse(day.end);
  return period === "overdue"
    ? time < start
    : period === "today"
      ? time >= start && time < end
      : period === "upcoming"
        ? time >= end
        : false;
}

async function taskPeriod(
  client: SupabaseClient,
  org: string,
  assignee: string | undefined,
  period: Period,
  day: Day,
  source: "work_tasks" | "sales_tasks",
): Promise<Loaded<HomeTask>> {
  const work = source === "work_tasks";
  let query = client
    .from(source)
    .select(
      work
        ? "id,organization_id,assigned_to,title,description,status,due_at,priority"
        : "id,organization_id,assigned_to,prospect_id,title,status,due_at",
      { count: "exact" },
    )
    .eq("organization_id", org)
    .in("status", work ? ["open", "in_progress"] : ["open"]);
  if (assignee) query = query.eq("assigned_to", assignee);
  if (period === "overdue") query = query.lt("due_at", day.start);
  if (period === "today") query = query.gte("due_at", day.start).lt("due_at", day.end);
  if (period === "upcoming") query = query.gte("due_at", day.end);
  if (period === "undated") query = query.is("due_at", null);
  const ordered = query.order("due_at", { nullsFirst: false }).order("id").limit(staffLimit);
  const result = work
    ? await scopedList(ordered, workRow, org, assignee, staffLimit)
    : await scopedList(ordered, salesRow, org, assignee, staffLimit);
  return result?.rows.every((row) => matchesPeriod(row.due_at, period, day)) ? result : null;
}

async function taskBuckets(
  client: SupabaseClient,
  org: string,
  assignee: string | undefined,
  day: Day,
  source: "work_tasks" | "sales_tasks",
  selectedPeriods: readonly Period[] = periods,
) {
  return Promise.all(
    selectedPeriods.map(async (period) => ({
      period,
      result: await taskPeriod(client, org, assignee, period, day, source),
    })),
  );
}

async function loadShifts(
  client: SupabaseClient,
  org: string,
  window: ReturnType<typeof helsinkiWorkWindow>,
  assignee?: string,
) {
  let query = client
    .from("work_shifts")
    .select("id,organization_id,assigned_to,label,starts_at,ends_at,status,notes", { count: "exact" })
    .eq("organization_id", org)
    .in("status", ["draft", "confirmed"])
    .lt("starts_at", window.end)
    .gt("ends_at", window.start);
  if (assignee) query = query.eq("assigned_to", assignee);
  const result = await scopedList(
    query.order("starts_at").order("id").limit(staffLimit),
    shiftRow,
    org,
    assignee,
    staffLimit,
  );
  return result?.rows.every(
    (row) =>
      Date.parse(row.starts_at) < Date.parse(window.end) &&
      Date.parse(row.ends_at) > Date.parse(window.start) &&
      Date.parse(row.starts_at) < Date.parse(row.ends_at),
  )
    ? result
    : null;
}

async function loadTargets(client: SupabaseClient, org: string, date: string, assignee?: string) {
  let query = client
    .from("sales_targets")
    .select("id,organization_id,assigned_to,metric_code,metric_unit,period_start,period_end,target_value", {
      count: "exact",
    })
    .eq("organization_id", org)
    .lte("period_start", date)
    .gte("period_end", date);
  if (assignee) query = query.eq("assigned_to", assignee);
  const result = await scopedList(
    query
      .order("period_start", { ascending: false })
      .order("assigned_to")
      .order("metric_code")
      .order("id")
      .limit(staffLimit),
    targetRow,
    org,
    assignee,
    staffLimit,
  );
  return result?.rows.every((row) => row.period_start <= date && row.period_end >= date) ? result : null;
}

export async function getRoleHome(context: Context, requested?: RoleHome, now = new Date()) {
  if (!context.active) return null;
  const { client, userId } = context;
  const org = context.active.id;
  const checks: readonly Permission[] = ["management.read", "management.write", "accounts.read", "sales.read"];
  const evaluated = await Promise.all(
    checks.map(async (permission) => {
      try {
        const identity = await requirePermission(client, org, permission);
        return identity.userId === userId ? permission : null;
      } catch {
        return null;
      }
    }),
  );
  const permissions = evaluated.filter((p): p is Permission => p !== null);
  const roles = permittedRoleHomes(permissions);
  const role = requested ? roles.find((item) => item.id === requested) : roles[0];
  if (requested && !role) return null;
  const day = helsinkiDay(now);
  const window = helsinkiWorkWindow(now);
  const isManager = role?.id === "management";
  const teamAllowed = isManager && permissions.includes("management.write");
  const salesAllowed = permissions.includes("sales.read") && (isManager || role?.id === "sales");
  const salesScope = isManager ? undefined : userId;
  // All reads use the authenticated request client. Work data is permitted for one's own active
  // membership; the live RLS policy grants organization-wide work reads only to management.write.
  const [
    work,
    salesTasks,
    team,
    teamSalesTasks,
    shifts,
    teamShifts,
    targets,
    teamTargets,
    opportunities,
    queue,
    completion,
  ] = await Promise.all([
    taskBuckets(client, org, userId, day, "work_tasks"),
    salesAllowed ? taskBuckets(client, org, userId, day, "sales_tasks") : null,
    teamAllowed ? taskBuckets(client, org, undefined, day, "work_tasks") : null,
    teamAllowed && salesAllowed ? taskBuckets(client, org, undefined, day, "sales_tasks") : null,
    loadShifts(client, org, window, userId),
    teamAllowed ? loadShifts(client, org, window) : null,
    loadTargets(client, org, window.day, userId),
    teamAllowed ? loadTargets(client, org, window.day) : null,
    salesAllowed
      ? (() => {
          let query = client
            .from("crm_active_opportunities")
            .select("id,organization_id,assigned_to,prospect_id,title,estimated_monthly_value_cents,next_action", {
              count: "exact",
            })
            .eq("organization_id", org);
          if (salesScope) query = query.eq("assigned_to", salesScope);
          return scopedList(
            query.order("updated_at", { ascending: false }).order("id").limit(limit),
            opportunity,
            org,
            salesScope,
          );
        })()
      : null,
    salesAllowed && role?.id === "sales"
      ? scopedList(
          client
            .from("crm_contactable_companies")
            .select("id,organization_id,assigned_to,name,next_action", { count: "exact" })
            .eq("organization_id", org)
            .eq("assigned_to", userId)
            .eq("status", "OK")
            .order("icp_score", { ascending: false, nullsFirst: false })
            .order("id")
            .limit(limit),
          contactable,
          org,
          userId,
        )
      : null,
    taskCompletionMode(client, org),
  ]);
  // An unverified probe renders the basic completion path; the save route still fails closed.
  const taskCompletion: TaskCompletionMode = completion ?? "basic";
  const completedSelection =
    taskCompletion === "outcome"
      ? `id,organization_id,assigned_to,title,status,completed_at,${completionColumns}`
      : "id,organization_id,assigned_to,title,status,completed_at";
  const weeklyWindow = isFocusedOperations(permissions) && isManager ? helsinkiWeekWindow(now) : null;
  const [management, profile, weeklyShifts, completedWork] = await Promise.all([
    isManager ? loadManagementOverview(client, org, userId, now) : null,
    isManager ? ownProfile(client, userId).catch(() => null) : null,
    weeklyWindow ? loadShifts(client, org, weeklyWindow, userId) : null,
    scopedList(
      client
        .from("work_tasks")
        .select(completedSelection, { count: "exact" })
        .eq("organization_id", org)
        .eq("assigned_to", userId)
        .eq("status", "done")
        .order("completed_at", { ascending: false, nullsFirst: false })
        .order("id")
        .limit(20),
      completedWorkRow,
      org,
      userId,
      20,
    ),
  ]);
  return {
    management,
    displayName: profile?.display_name ?? null,
    weeklyWindow,
    weeklyShifts,
    completedWork,
    role,
    roles,
    day,
    work,
    salesTasks,
    team,
    shifts,
    teamShifts,
    targets,
    teamTargets,
    teamSalesTasks,
    teamAllowed,
    opportunities,
    queue,
    salesAllowed,
    taskCompletion,
    userId,
  };
}

export type RoleHomeData = NonNullable<Awaited<ReturnType<typeof getRoleHome>>>;
