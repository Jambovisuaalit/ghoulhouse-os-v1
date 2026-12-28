import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { authForm, credentialsSchema } from "@/lib/auth/forms";
import { authRedirect, clearAuthCookies, privateResponse, routeClient, sameOriginPost } from "@/lib/auth/http";
import { assertInviteOnly, verifiedPasswordUser } from "@/lib/auth/session";
import { authConfig } from "@/lib/supabase/config";

export async function POST(request: NextRequest) {
  try {
    if (!sameOriginPost(request)) {
      return privateResponse(new NextResponse("Pyyntö estetty.", { status: 403 }));
    }
    const response = authRedirect("/portal/sign-in?status=invalid");
    const client = routeClient(request, response);
    try {
      const credentials = credentialsSchema.parse(await authForm(request));
      await assertInviteOnly();
      const { error } = await client.auth.signInWithPassword(credentials);
      if (error) throw new Error("Access denied");
      const user = await verifiedPasswordUser(client);
      if (!user?.email) throw new Error("Access denied");
      const { data: access, error: accessError } = await client
        .from("customer_portal_access")
        .select("id")
        .eq("user_id", user.id)
        .eq("invited_email", user.email.trim().toLowerCase())
        .eq("status", "active")
        .is("revoked_at", null)
        .limit(2);
      if (accessError || access?.length !== 1) throw new Error("Access denied");
      const { data: onboarding, error: onboardingError } = await client
        .from("customer_portal_onboarding")
        .select("completed_at, skipped_at")
        .eq("access_id", access[0].id)
        .eq("onboarding_version", 1)
        .maybeSingle();
      if (onboardingError) throw new Error("Access denied");
      const destination = (onboarding?.completed_at || onboarding?.skipped_at) ? "/portal" : "/portal/onboarding";
      response.headers.set("Location", new URL(destination, authConfig().origin).toString());
    } catch {
      try {
        await client.auth.signOut({ scope: "local" });
      } catch {
        // Clear local cookies even if the provider is unavailable.
      }
      clearAuthCookies(request, response);
    }
    return response;
  } catch {
    return privateResponse(new NextResponse("Kirjautumispalvelu ei ole käytettävissä.", { status: 503 }));
  }
}
