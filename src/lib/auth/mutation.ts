import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import type { SupabaseClient } from "@supabase/supabase-js";

import { authConfig } from "../supabase/config";
import { authForm } from "./forms";
import { authRedirect, clearAuthCookies, privateResponse, routeClient, sameOriginPost } from "./http";

export async function authMutation(
  request: NextRequest,
  work: (client: SupabaseClient, form: Record<string, string>) => Promise<string>,
) {
  try {
    const config = authConfig();
    if (!sameOriginPost(request)) return privateResponse(new NextResponse("Pyyntö estetty.", { status: 403 }));
    const response = authRedirect("/auth/login?status=invalid");
    try {
      const form = await authForm(request);
      const client = routeClient(request, response);
      const destination = await work(client, form);
      response.headers.set("Location", new URL(destination, config.origin).toString());
    } catch {
      // Never expose raw provider errors, credentials, invite tokens or user existence.
      clearAuthCookies(request, response);
    }
    return response;
  } catch {
    return privateResponse(new NextResponse("Kirjautumispalvelu ei ole käytettävissä.", { status: 503 }));
  }
}
