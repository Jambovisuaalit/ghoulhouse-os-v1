import type { NextRequest } from "next/server";

import { inviteSchema } from "@/lib/auth/forms";
import { authMutation } from "@/lib/auth/mutation";
import { assertInviteOnly, verifiedIdentity } from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  return authMutation(request, async (client, form) => {
    const { token_hash } = inviteSchema.parse(form);
    await assertInviteOnly();
    const { error } = await client.auth.verifyOtp({ token_hash, type: "invite" });
    if (error || !(await verifiedIdentity(client))) throw new Error("Invalid invitation");
    return "/auth/invite?activate=true";
  });
}
