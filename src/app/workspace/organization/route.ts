import type { NextRequest } from "next/server";

import { authConfig } from "@/lib/supabase/config";
import { ACTIVE_ORGANIZATION, organizationIdSchema, WorkspaceDenied } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";

export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, _client, form, response) => {
      const id = organizationIdSchema.parse(form.organization_id);
      if (!context.organizations.some((org) => org.id === id)) throw new WorkspaceDenied();
      response.headers.set("Location", new URL("/workspace", authConfig().origin).toString());
      response.cookies.set(ACTIVE_ORGANIZATION, id, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: authConfig().secure,
        maxAge: 60 * 60 * 24 * 7,
      });
    },
    "/auth/select-organization",
  );
}
