import type { NextRequest } from "next/server";

import { activationSchema } from "@/lib/auth/forms";
import { authMutation } from "@/lib/auth/mutation";
import { verifiedIdentity } from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  return authMutation(request, async (client, form) => {
    const { password } = activationSchema.parse(form);
    if (!(await verifiedIdentity(client))) throw new Error("Access denied");
    const { error } = await client.auth.updateUser({ password });
    if (error) throw new Error("Activation failed");
    const result = await client.auth.signOut({ scope: "local" });
    if (result.error) throw new Error("Sign out failed");
    return "/auth/login?status=activated";
  });
}
