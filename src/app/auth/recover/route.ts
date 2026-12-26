import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { z } from "zod";

import { authForm } from "@/lib/auth/forms";
import { authRedirect, privateResponse, sameOriginPost } from "@/lib/auth/http";
import { assertInviteOnly } from "@/lib/auth/session";
import { authConfig } from "@/lib/supabase/config";
import { requestClient } from "@/lib/supabase/core";

export async function POST(request: NextRequest) {
  try {
    const config = authConfig();
    if (!sameOriginPost(request)) return privateResponse(new NextResponse("Pyyntö estetty.", { status: 403 }));
    // Generic response for invalid, absent, rate-limited and provider-failed accounts.
    // No client-visible provider error, email echo or session-cookie writes.
    try {
      const form = await authForm(request);
      const email = z.email().max(254).parse(form.email);
      await assertInviteOnly();
      const client = requestClient({ getAll: () => [], setAll: () => undefined });
      await client.auth.resetPasswordForEmail(email, { redirectTo: `${config.origin}/auth/reset-password` });
    } catch {
      /* Deliberately indistinguishable account response. Provider rate limits remain enabled. */
    }
    return authRedirect("/auth/forgot-password?sent=true");
  } catch {
    return privateResponse(new NextResponse("Kirjautumispalvelu ei ole käytettävissä.", { status: 503 }));
  }
}
