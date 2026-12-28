import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { requestClient } from "@/lib/supabase/core";

import { activationSchema, authForm, inviteSchema } from "./forms";
import { authRedirect, clearAuthCookies, privateResponse, sameOriginPost } from "./http";
import { assertInviteOnly, verifiedIdentity } from "./session";

// Purpose is a handler constant, never selected by a cookie or request parameter.
// Provider OTP verifies expiry and single-use; no intermediate browser capability.
export function isolatedPasswordClient() {
  const jar = new Map<string, string>();
  return requestClient({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    setAll: (updates) => {
      for (const item of updates) jar.set(item.name, item.value);
    },
  });
}
export async function tokenPassword(request: NextRequest, purpose: "invite" | "recovery") {
  try {
    if (!sameOriginPost(request)) return privateResponse(new NextResponse("Pyyntö estetty.", { status: 403 }));
    let mutated = false;
    try {
      const form = await authForm(request);
      const { password } = activationSchema.parse(form);
      const { token_hash } = inviteSchema.parse(form);
      if (form.type !== undefined && form.type !== purpose) throw Error("Wrong purpose");
      await assertInviteOnly();
      const client = isolatedPasswordClient();
      try {
        const verified = await client.auth.verifyOtp({ token_hash, type: purpose });
        if (verified.error || !verified.data.user) throw Error("Token denied");
        const identity = await verifiedIdentity(client);
        if (!identity || identity.id !== verified.data.user.id || (purpose === "invite" && !identity.invited_at))
          throw Error("Token identity denied");
        const changed = await client.auth.updateUser({ password });
        if (changed.error) throw Error("Password update unconfirmed");
        mutated = true;
        const revoked = await client.auth.signOut({ scope: "global" });
        if (revoked.error) throw Error("Revocation unconfirmed");
        const response = authRedirect(purpose === "invite" ? "/login?status=activated" : "/login?status=reset");
        clearAuthCookies(request, response);
        return response;
      } finally {
        await client.auth.signOut({ scope: "local" }).catch(() => undefined);
      }
    } catch {
      // Never return token/session/password/provider details. A consumed token is
      // not restored after an upstream failure; request a new link instead.
      const response = authRedirect(mutated ? "/login?status=password_change_unconfirmed" : "/login?status=invalid");
      if (mutated) clearAuthCookies(request, response);
      return response;
    }
  } catch {
    return privateResponse(new NextResponse("Kirjautumispalvelu ei ole käytettävissä.", { status: 503 }));
  }
}
