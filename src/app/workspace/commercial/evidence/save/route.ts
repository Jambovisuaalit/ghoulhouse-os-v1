import type { NextRequest } from "next/server";

import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import { WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";

export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, client, form, response) => {
      if (!context.active) throw new WorkspaceDenied();
      const org = context.active.id;
      for (const p of ["sales.read", "management.write"] as const)
        await requirePermission(client, org, p).catch(() => {
          throw new WorkspaceDenied();
        });
      const action = z.enum(["verify", "revoke", "handoff"]).parse(form.action);
      const opportunity = z.uuid().parse(form.opportunity_id);
      if (action !== "handoff") z.literal("on").parse(form.reviewed_source);
      const result =
        action === "handoff"
          ? await client.rpc("gh_commercial_handoff", {
              p_org: org,
              p_opportunity: opportunity,
              p_acceptance: z.uuid().parse(form.acceptance_source_id),
              p_effective: z.uuid().parse(form.effective_source_id),
              p_prepayment: z.uuid().parse(form.prepayment_source_id),
              p_contract: z.uuid().parse(form.contract_id),
              p_start: z.iso.datetime().parse(form.start_at),
              p_owner: z.uuid().parse(form.production_owner_id),
            })
          : await client.rpc("gh_commercial_evidence_event", {
              p_org: org,
              p_source: z.uuid().parse(form.source_id),
              p_event: action === "verify" ? "verified" : "revoked",
              p_reason: z.string().trim().min(1).max(1000).parse(form.reason),
            });
      if (result.error) {
        if (result.error.code === "42501") throw new WorkspaceDenied();
        if (["23514", "23505", "23503"].includes(result.error.code)) throw new Error("Evidence requirements not met");
        throw new WorkspaceUnavailable();
      }
      z.uuid().parse(result.data);
      const target = new URL(response.headers.get("Location") ?? request.url);
      target.pathname = "/workspace/commercial/evidence";
      target.search = new URLSearchParams({ opportunity, saved: "true" }).toString();
      response.headers.set("Location", target.toString());
    },
    "/workspace/commercial/offers",
  );
}
