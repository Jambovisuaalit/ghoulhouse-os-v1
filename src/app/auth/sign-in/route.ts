import type { NextRequest } from "next/server";

import { credentialsSchema } from "@/lib/auth/forms";
import { authMutation } from "@/lib/auth/mutation";
import { assertInviteOnly, verifiedPasswordUser } from "@/lib/auth/session";
import { loadWorkspace } from "@/lib/workspace/context";

export async function POST(request: NextRequest) {
  return authMutation(request, async (client, form) => {
    const credentials = credentialsSchema.parse(form);
    await assertInviteOnly();
    const { error } = await client.auth.signInWithPassword(credentials);
    if (error || !(await verifiedPasswordUser(client))) {
      await client.auth.signOut({ scope: "local" });
      throw new Error("Access denied");
    }
    const context = await loadWorkspace(client, undefined);
    return context.organizations.length ? "/auth/select-organization" : "/auth/pending";
  });
}
