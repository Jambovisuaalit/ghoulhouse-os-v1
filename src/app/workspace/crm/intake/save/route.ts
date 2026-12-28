import type { NextRequest } from "next/server";

import { requirePermission } from "@/lib/auth/authorization";
import { identityInput } from "@/lib/crm/intake";
import { idSchema } from "@/lib/crm/production";
import { WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";

export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, client, form, response) => {
      if (!context.active) throw new WorkspaceDenied();
      for (const permission of ["sales.read", "sales.create", "management.write"] as const)
        await requirePermission(client, context.active.id, permission).catch(() => {
          throw new WorkspaceDenied();
        });
      const input = identityInput.parse(form);
      const result = await client.rpc("gh_crm_intake_identity", {
        p_org: context.active.id,
        p_intake: input.intake_id,
        p_business_id: input.business_id,
        p_official_name: input.official_name,
        p_source_ref: input.source_ref,
        p_note: input.review_note,
        p_expected: input.expected,
        p_attested: true,
      });
      if (result.error) {
        if (result.error.code === "42501") throw new WorkspaceDenied();
        if (result.error.code === "23514") throw new Error("Intake review validation failed");
        throw new WorkspaceUnavailable();
      }
      const id = idSchema.parse(result.data);
      const url = new URL(response.headers.get("Location") ?? request.url);
      url.pathname = "/workspace/crm/company";
      url.search = "";
      url.searchParams.set("id", id);
      url.searchParams.set("saved", "true");
      response.headers.set("Location", url.toString());
    },
    "/workspace/crm/research",
  );
}
