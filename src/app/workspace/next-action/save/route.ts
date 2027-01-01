import type { NextRequest } from "next/server";

import { z } from "zod";

import { activeTask, dependency, taskKey, taskKind } from "@/lib/dashboard/next-action";
import { loadNextActionTasks } from "@/lib/dashboard/next-action.server";
import { WorkspaceConflict, WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";

export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, client, form) => {
      if (!context.active) throw new WorkspaceDenied();
      const kind = taskKind.parse(form.kind);
      const id = z.guid().parse(form.id);
      const revision = z.coerce.number().int().min(0).max(2147483646).parse(form.revision);
      const impact = form.impact === "unknown" ? null : z.coerce.number().int().min(0).max(3).parse(form.impact);
      const dependencies = z
        .array(dependency)
        .max(20)
        .parse(
          Object.entries(form)
            .filter(([key, value]) => key.startsWith("dep:") && value === "on")
            .map(([key]) => {
              const [, kind, id] = key.split(":");
              return { kind, id };
            }),
        );
      const rows = await loadNextActionTasks(client, context.active.id, context.userId);
      if (!rows) throw new WorkspaceUnavailable();
      const task = rows.find((row) => row.kind === kind && row.id === id && activeTask(row));
      if (!task) throw new WorkspaceDenied();
      if ((task.revision ?? 0) !== revision) throw new WorkspaceConflict();
      if (dependencies.some((edge) => taskKey(edge) === taskKey(task))) throw Error("Invalid dependency");
      const result = await client.rpc("gh_save_next_action_context", {
        p_org: context.active.id,
        p_kind: kind,
        p_task: id,
        p_impact: impact,
        p_dependencies: dependencies,
        p_revision: revision,
      });
      if (["40001", "23505"].includes(result.error?.code ?? "")) throw new WorkspaceConflict();
      if (result.error?.code === "42501") throw new WorkspaceDenied();
      if (["23514", "22P02", "22003"].includes(result.error?.code ?? "")) throw Error("Invalid planning input");
      if (result.error || result.data !== revision + 1) throw new WorkspaceUnavailable();
      // Redirect to a new server render, never optimistic success before persistence.
    },
    "/workspace",
  );
}
