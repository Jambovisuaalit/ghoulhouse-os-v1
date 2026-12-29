import type { NextRequest } from "next/server";

import { requirePermission } from "@/lib/auth/authorization.server";
import { researchSubmission } from "@/lib/research/assignments";
import { WorkspaceConflict, WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";

export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, client, form, response) => {
      if (!context.active) throw new WorkspaceDenied();
      const org = context.active.id;
      const user = context.userId;
      for (const permission of ["management.read", "management.write"] as const) {
        const identity = await requirePermission(client, org, permission).catch(() => null);
        if (identity?.userId !== user) throw new WorkspaceDenied();
      }
      const input = researchSubmission.parse(form);
      const state = input.action === "submit" ? "submitted" : "open";
      const result = await client
        .from("crm_research_assignments")
        .update({
          source_url: input.source_url,
          finding: input.finding,
          contact_hint: input.contact_hint,
          assessment: input.assessment,
          state,
        })
        .eq("organization_id", org)
        .eq("assigned_to", user)
        .eq("id", input.id)
        .eq("revision", input.revision)
        .eq("state", "open")
        .select("id,organization_id,assigned_to,state,revision,batch_no")
        .maybeSingle();
      if (result.error) {
        if (result.error.code === "42501") throw new WorkspaceDenied();
        throw new WorkspaceUnavailable();
      }
      if (!result.data) throw new WorkspaceConflict();
      if (
        result.data.id !== input.id ||
        result.data.organization_id !== org ||
        result.data.assigned_to !== user ||
        result.data.state !== state ||
        result.data.revision !== input.revision + 1 ||
        !Number.isInteger(result.data.batch_no) ||
        result.data.batch_no < 1 ||
        result.data.batch_no > 999
      )
        throw new WorkspaceUnavailable();
      response.headers.set("Location", `/workspace/research?batch=${result.data.batch_no}&saved=1`);
    },
    "/workspace/research",
  );
}
