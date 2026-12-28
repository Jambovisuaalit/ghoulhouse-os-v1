import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { z } from "zod";

import { activationSchema, authForm } from "@/lib/auth/forms";
import { authRedirect, clearAuthCookies, privateResponse, sameOriginPost } from "@/lib/auth/http";
import { isolatedPasswordClient } from "@/lib/auth/password-flows";
import { verifiedPasswordUser } from "@/lib/auth/session";
import { requestClient } from "@/lib/supabase/core";

export async function POST(request: NextRequest) {
  try {
    if (!sameOriginPost(request)) return privateResponse(new NextResponse("Pyyntö estetty.", { status: 403 }));
    let mutated = false;
    try {
      const form = await authForm(request);
      const { password } = activationSchema.parse(form);
      const current = z.string().min(1).max(128).parse(form.current_password);
      if (password === current) throw Error("Must change password");
      // Never accept email, user-id, nonce, AMR or last-login from the browser.
      // Auth identity is re-read; cookie jar cannot issue a fresh browser session.
      const caller = requestClient({
        getAll: () => request.cookies.getAll(),
        setAll: () => {
          throw Error("Refresh required");
        },
      });
      const user = await verifiedPasswordUser(caller);
      if (!user?.email) throw Error("Not verified");
      const isolated = isolatedPasswordClient();
      try {
        const signin = await isolated.auth.signInWithPassword({ email: user.email, password: current });
        if (signin.error) throw Error("Reauthentication denied");
        const reauthenticated = await verifiedPasswordUser(isolated);
        if (reauthenticated?.id !== user.id) throw Error("Identity mismatch");
        // Pass current_password as well: provider can validate at the mutation,
        // preventing a replay/race from relying solely on a prior signIn check.
        const update = await isolated.auth.updateUser({ password, current_password: current });
        if (update.error) throw Error("Password update unconfirmed");
        mutated = true;
        const revoked = await isolated.auth.signOut({ scope: "global" });
        if (revoked.error) throw Error("Revocation unconfirmed");
      } finally {
        // Best effort cleanup on failure, no reusable reauth session/cookie returned.
        await isolated.auth.signOut({ scope: "local" }).catch(() => undefined);
      }
      const response = authRedirect("/login?status=password_changed");
      clearAuthCookies(request, response);
      return response;
    } catch {
      // A password change may have succeeded before a later revocation failure;
      // never falsely report complete success or echo provider/account details.
      if (mutated) {
        const response = authRedirect("/login?status=password_change_unconfirmed");
        clearAuthCookies(request, response);
        return response;
      }
      return authRedirect("/auth/change-password?status=unconfirmed");
    }
  } catch {
    return privateResponse(new NextResponse("Kirjautumispalvelu ei ole käytettävissä.", { status: 503 }));
  }
}
