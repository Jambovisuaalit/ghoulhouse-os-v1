import type { NextRequest } from "next/server";

import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import { contractEvidence } from "@/lib/commercial/contract-lifecycle";
import { lineInput, productInput, text, uuid } from "@/lib/commercial/persistence";
import { signatureInstant } from "@/lib/commercial/signature-time";
import { WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";

export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, client, form, response) => {
      if (!context.active) throw new WorkspaceDenied();
      const org = context.active.id;
      const action = z
        .enum(["catalog", "release", "offer", "approve", "contract", "contract-status", "contract-signature"])
        .parse(form.action);
      const permission = action === "offer" ? "sales.create" : "management.write";
      for (const p of ["sales.read", permission] as const)
        await requirePermission(client, org, p).catch(() => {
          throw new WorkspaceDenied();
        });
      let result: { data: unknown; error: { code?: string } | null };
      if (action === "catalog") {
        result = await client.rpc("gh_commercial_catalog", {
          p_org: org,
          p_code: text(80).parse(form.code),
          p_version: z.coerce.number().int().min(1).max(1000000).parse(form.version),
          p_terms: text(8000).parse(form.terms),
          p_products: z.array(productInput).min(1).max(50).parse(JSON.parse(form.products)),
        });
      } else if (action === "release") {
        result = await client.rpc("gh_commercial_release", { p_org: org, p_catalog: uuid.parse(form.catalog_id) });
      } else if (action === "offer") {
        result = await client.rpc("gh_commercial_offer", {
          p_org: org,
          p_opportunity: uuid.parse(form.opportunity_id),
          p_catalog: uuid.parse(form.catalog_id),
          p_title: text(200).parse(form.title),
          p_previous: form.previous_id ? uuid.parse(form.previous_id) : null,
          p_request: uuid.parse(form.request_id),
          p_lines: z.array(lineInput).min(1).max(50).parse(JSON.parse(form.lines)),
        });
      } else if (action === "approve") {
        result = await client.rpc("gh_commercial_approve", {
          p_org: org,
          p_offer: uuid.parse(form.offer_id),
          p_reason: text(1000).parse(form.reason),
        });
      } else if (action === "contract-signature") {
        const evidence = contractEvidence.parse({
          status: "accepted",
          evidence_reference: form.evidence_reference,
          evidence_note: "Allekirjoitus tarkastettu",
          verified: form.verified === "on",
        });
        result = await client.rpc("gh_record_contract_signature", {
          p_org: org,
          p_contract: uuid.parse(form.contract_id),
          p_signed_at: signatureInstant(form),
          p_reference: evidence.evidence_reference,
          p_verified: evidence.verified,
        });
      } else if (action === "contract-status") {
        const evidence = contractEvidence.parse({ ...form, verified: form.verified === "on" });
        result = await client.rpc("gh_commercial_contract_status", {
          p_org: org,
          p_contract: uuid.parse(form.contract_id),
          p_status: evidence.status,
          p_evidence_reference: evidence.evidence_reference,
          p_evidence_note: evidence.evidence_note,
          p_verified: evidence.verified,
        });
      } else {
        result = await client.rpc("gh_commercial_contract", { p_org: org, p_offer: uuid.parse(form.offer_id) });
      }
      if (result.error) {
        if (result.error.code === "42501") throw new WorkspaceDenied();
        if (["23514", "23505", "23503", "22P02", "22003"].includes(result.error.code ?? ""))
          throw Error("Invalid commercial state");
        throw new WorkspaceUnavailable();
      }
      uuid.parse(result.data);
      const url = new URL(response.headers.get("Location") ?? request.url);
      url.pathname = ["contract-status", "contract-signature"].includes(action)
        ? "/workspace/commercial/contracts"
        : "/workspace/commercial/offers";
      url.search = "";
      url.searchParams.set("saved", "true");
      response.headers.set("Location", url.toString());
    },
    "/workspace/commercial/offers",
  );
}
