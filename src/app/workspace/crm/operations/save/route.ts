import type { NextRequest } from "next/server";

import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import { prospectStage, prospectTransitions } from "@/lib/crm/operational";
import { WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";

export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, client, form, response) => {
      if (!context.active) throw new WorkspaceDenied();
      const org = context.active.id;
      const id = z.uuid().parse(form.prospect_id);
      const stage = prospectStage.parse(form.stage);
      for (const p of ["sales.read", "sales.update"] as const)
        await requirePermission(client, org, p).catch(() => {
          throw new WorkspaceDenied();
        });
      if (stage === "APPROVED")
        await requirePermission(client, org, "management.write").catch(() => {
          throw new WorkspaceDenied();
        });
      const existing = await client
        .from("prospects")
        .select("id,workflow_stage")
        .eq("organization_id", org)
        .eq("id", id)
        .maybeSingle();
      if (existing.error) throw new WorkspaceUnavailable();
      if (!existing.data) throw new WorkspaceDenied();
      const current = prospectStage.parse(existing.data.workflow_stage);
      if (!(prospectTransitions[current] as readonly string[]).includes(stage))
        throw new Error("Invalid stage transition");
      const result = await client.rpc("gh_prospect_stage", { p_org: org, p_prospect: id, p_stage: stage });
      if (result.error || result.data !== id) {
        if (result.error?.code === "42501") throw new WorkspaceDenied();
        if (result.error?.code === "23514") throw new Error("Evidence or current state required");
        throw new WorkspaceUnavailable();
      }
      const target = new URL(response.headers.get("Location") ?? request.url);
      target.pathname = "/workspace/crm/operations";
      target.search = "?saved=true";
      response.headers.set("Location", target.toString());
    },
    "/workspace/crm/overview",
  );
}
