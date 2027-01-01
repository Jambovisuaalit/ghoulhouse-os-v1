import type { NextRequest } from "next/server";

import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization.server";
import { helsinkiDay } from "@/lib/dashboard/role-home";
import { taskCompletionMode } from "@/lib/dashboard/task-completion";
import { WorkspaceConflict, WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";

const taskId = z.uuid();
const creation = z.object({
  id: taskId,
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000),
  due: z.union([z.literal(""), z.iso.date()]),
  priority: z.coerce.number().int().min(1).max(5),
});
const transition = z
  .object({ id: taskId, status: z.enum(["open", "in_progress"]), next: z.enum(["in_progress", "done"]) })
  .refine((value) => value.status !== value.next);

// Evidence is a plain reference (message, approval note) or an http(s) link. A label such as
// "Email: customer approved" is plain text, so only a scheme followed by "//" marks a link;
// dangerous schemes are refused even without it.
const dangerousScheme = /^(?:javascript|data|vbscript|file):/i;
const schemeWithAuthority = /^[a-z][a-z0-9+.-]*:\/\//i;

function evidenceReference(value: string) {
  if (dangerousScheme.test(value)) return false;
  if (!schemeWithAuthority.test(value)) return true;
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}
const completionRecord = z.object({
  outcome: z.string().trim().min(3).max(500),
  evidence: z.string().trim().min(2).max(500).refine(evidenceReference),
});

export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, client, form) => {
      if (!context.active) throw new WorkspaceDenied();
      const org = context.active.id;
      const user = context.userId;
      for (const permission of ["management.read", "management.write"] as const) {
        const identity = await requirePermission(client, org, permission).catch(() => null);
        if (identity?.userId !== user) throw new WorkspaceDenied();
      }
      // Never use an owner or tenant supplied by the browser.
      if (form.action === "create") {
        const data = creation.parse(form);
        const due = data.due
          ? new Date(Date.parse(helsinkiDay(new Date(data.due + "T12:00:00Z")).end) - 1).toISOString()
          : null;
        const row = {
          id: data.id,
          organization_id: org,
          assigned_to: user,
          created_by: user,
          title: data.title,
          description: data.description,
          due_at: due,
          priority: data.priority,
          status: "open",
        };
        const result = await client
          .from("work_tasks")
          .insert(row)
          .select("id,organization_id,assigned_to,status")
          .single();
        if (result.error?.code === "23505") throw new WorkspaceConflict();
        if (
          result.error ||
          result.data?.id !== data.id ||
          result.data.organization_id !== org ||
          result.data.assigned_to !== user ||
          result.data.status !== "open"
        )
          throw new WorkspaceUnavailable();
        return;
      }
      if (form.action !== "transition") throw new WorkspaceDenied();
      const { id, status, next } = transition.parse(form);
      const update: Record<string, unknown> = {
        status: next,
        completed_at: next === "done" ? new Date().toISOString() : null,
      };
      if (next === "done") {
        const mode = await taskCompletionMode(client, org);
        if (mode === null) throw new WorkspaceUnavailable();
        // No false completion: when the database holds completion records, done requires them.
        if (mode === "outcome") {
          const record = completionRecord.parse(form);
          update.completion_outcome = record.outcome;
          update.completion_evidence = record.evidence;
        }
      }
      const result = await client
        .from("work_tasks")
        .update(update)
        .eq("id", id)
        .eq("organization_id", org)
        .eq("assigned_to", user)
        .eq("status", status)
        .select("id,organization_id,assigned_to,status")
        .maybeSingle();
      if (result.error) throw new WorkspaceUnavailable();
      if (!result.data) throw new WorkspaceConflict();
      if (
        result.data.id !== id ||
        result.data.organization_id !== org ||
        result.data.assigned_to !== user ||
        result.data.status !== next
      )
        throw new WorkspaceUnavailable();
    },
    // Focus Mode stays in place across transitions; a finished task also names its recorded work.
    (form) => {
      if (form.action !== "transition") return "/workspace";
      const params = new URLSearchParams();
      if (form.from === "focus") params.set("focus", "1");
      if (form.next === "done") {
        const id = taskId.safeParse(form.id);
        if (id.success) params.set("valmis", id.data);
      }
      const query = params.toString();
      return query ? `/workspace?${query}` : "/workspace";
    },
  );
}
