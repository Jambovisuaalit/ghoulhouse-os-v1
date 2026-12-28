import type { NextRequest } from "next/server";

import { ownProfile, profileNameSchema, WorkspaceUnavailable } from "@/lib/workspace/context";
import { workspaceMutation } from "@/lib/workspace/mutation";

export async function POST(request: NextRequest) {
  return workspaceMutation(
    request,
    async (context, client, form, response) => {
      const displayName = profileNameSchema.parse(form.display_name);
      if (!(await ownProfile(client, context.userId))) throw new WorkspaceUnavailable();
      const result = await client
        .from("profiles")
        .update({ display_name: displayName })
        .eq("id", context.userId)
        .select("id,display_name")
        .single();
      if (result.error || result.data?.id !== context.userId || result.data?.display_name !== displayName)
        throw new WorkspaceUnavailable();
      const url = new URL(response.headers.get("Location") ?? request.url);
      url.searchParams.set("saved", "true");
      response.headers.set("Location", url.toString());
    },
    "/workspace/profile",
  );
}
