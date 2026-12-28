import type { NextRequest } from "next/server";

import { requirePermission } from "@/lib/auth/authorization";
import { idSchema } from "@/lib/crm/production";
import { callInput } from "@/lib/crm/quick-call";
import { WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";
export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, client, form, response) => {
      if (!context.active) throw new WorkspaceDenied();
      for (const permission of ["sales.read", "sales.update"] as const)
        await requirePermission(client, context.active.id, permission).catch(() => {
          throw new WorkspaceDenied();
        });
      const input = callInput.parse(form);
      const result = await client.rpc("gh_crm_quick_call", {
        p_org: context.active.id,
        p_company: input.company_id,
        p_contact: input.contact_id,
        p_outcome: input.outcome,
        p_next_action: input.next_action,
        p_note: input.note,
        p_request: input.request_id,
      });
      if (result.error) {
        if (result.error.code === "42501") throw new WorkspaceDenied();
        if (result.error.code === "23514") throw Error("Invalid call");
        throw new WorkspaceUnavailable();
      }
      idSchema.parse(result.data);
      const url = new URL(response.headers.get("Location") ?? request.url);
      url.pathname = "/workspace/crm/company";
      url.search = "";
      url.searchParams.set("id", input.company_id);
      url.searchParams.set("saved", "true");
      response.headers.set("Location", url.toString());
    },
    "/workspace/crm/overview",
  );
}
