import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { activationSchema, authForm, inviteSchema } from "@/lib/auth/forms";
import { authRedirect, clearAuthCookies, privateResponse, sameOriginPost } from "@/lib/auth/http";
import { assertInviteOnly, verifiedIdentity } from "@/lib/auth/session";
import { requestClient } from "@/lib/supabase/core";

export async function POST(request: NextRequest) {
  try {
    if (!sameOriginPost(request)) return privateResponse(new NextResponse("Pyyntö estetty.", { status: 403 }));
    let destination = "/login?status=invalid";
    try {
      const form = await authForm(request);
      const { password } = activationSchema.parse(form);
      const { token_hash } = inviteSchema.parse(form);
      await assertInviteOnly();
      // Fresh, isolated recovery session. Never accept the caller's normal session as
      // authority to reset; never expose a recovery session to a browser or workspace.
      const jar = new Map<string, string>();
      const client = requestClient({
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        setAll: (updates) => {
          for (const item of updates) jar.set(item.name, item.value);
        },
      });
      const verified = await client.auth.verifyOtp({ token_hash, type: "recovery" });
      if (verified.error || !(await verifiedIdentity(client))) throw new Error("Invalid recovery");
      const changed = await client.auth.updateUser({ password });
      if (changed.error) throw new Error("Password change rejected");
      const revoked = await client.auth.signOut({ scope: "global" });
      if (revoked.error) throw new Error("Session revocation unconfirmed");
      destination = "/login?status=reset";
    } catch {
      /* Never echo a token/provider message or claim an unconfirmed success. */
    }
    const response = authRedirect(destination);
    clearAuthCookies(request, response);
    return response;
  } catch {
    return privateResponse(new NextResponse("Kirjautumispalvelu ei ole käytettävissä.", { status: 503 }));
  }
}
