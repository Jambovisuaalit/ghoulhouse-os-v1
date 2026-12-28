import type { NextRequest } from "next/server";

import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import { discoveryInput, handoffInput, lossInput } from "@/lib/crm/sales-record";
import { WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";

export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, client, form, response) => {
      if (!context.active) throw new WorkspaceDenied();
      const org = context.active.id;
      const kind = z.enum(["discovery", "loss", "handoff_request"]).parse(form.kind);
      for (const permission of ["sales.read", "sales.update"] as const)
        await requirePermission(client, org, permission).catch(() => {
          throw new WorkspaceDenied();
        });
      if (kind === "handoff_request")
        await requirePermission(client, org, "management.write").catch(() => {
          throw new WorkspaceDenied();
        });
      const id = z.uuid().parse(form.opportunity_id);
      let payload: Record<string, string>;
      if (kind === "discovery") payload = discoveryInput.parse(form);
      else if (kind === "loss") payload = lossInput.parse(form);
      else payload = handoffInput.parse(form);
      const result = await client.rpc("gh_sales_record", {
        p_org: org,
        p_opportunity: id,
        p_kind: kind,
        p_payload: payload,
      });
      if (result.error) {
        if (result.error.code === "42501") throw new WorkspaceDenied();
        if (["23514", "22P02"].includes(result.error.code)) throw new Error("Workflow not eligible");
        throw new WorkspaceUnavailable();
      }
      z.uuid().parse(result.data);
      const target = new URL(response.headers.get("Location") ?? request.url);
      target.pathname = "/workspace/crm/sales-record";
      target.search = new URLSearchParams({ id, saved: "true" }).toString();
      response.headers.set("Location", target.toString());
    },
    "/workspace/crm/overview",
  );
}
