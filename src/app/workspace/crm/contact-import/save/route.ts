import type { NextRequest } from "next/server";

import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import { parseContactCsv } from "@/lib/crm/contact-import";
import { WorkspaceDenied, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";

export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, client, form, response) => {
      if (!context.active) throw new WorkspaceDenied();
      const org = context.active.id;
      for (const p of ["sales.read", "sales.create"] as const)
        await requirePermission(client, org, p).catch(() => {
          throw new WorkspaceDenied();
        });
      const action = z.enum(["preview", "commit"]).parse(form.action);
      const result =
        action === "preview"
          ? await client.rpc("gh_contact_import_preview", {
              p_org: org,
              p_request: z.uuid().parse(form.request_id),
              p_source: z.string().trim().min(1).max(120).parse(form.source_name),
              p_rows: parseContactCsv(form.csv),
            })
          : await client.rpc("gh_contact_import_commit", { p_org: org, p_import: z.uuid().parse(form.import_id) });
      if (result.error) {
        if (result.error.code === "42501") throw new WorkspaceDenied();
        if (result.error.code === "23514") throw new Error("Invalid import state");
        throw new WorkspaceUnavailable();
      }
      const id = z.uuid().parse(result.data);
      const target = new URL(response.headers.get("Location") ?? request.url);
      target.pathname = "/workspace/crm/contact-import";
      target.search = "";
      target.searchParams.set("id", id);
      response.headers.set("Location", target.toString());
    },
    "/workspace/crm/overview",
  );
}
