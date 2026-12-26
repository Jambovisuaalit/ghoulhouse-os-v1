import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { authRedirect, clearAuthCookies, privateResponse, routeClient, sameOriginPost } from "@/lib/auth/http";

export async function POST(request: NextRequest) {
  try {
    if (!sameOriginPost(request)) return privateResponse(new NextResponse("Pyyntö estetty.", { status: 403 }));
    const response = authRedirect("/auth/login?status=signedout");
    try {
      const { error } = await routeClient(request, response).auth.signOut({ scope: "local" });
      if (error) throw new Error("Sign out failed");
    } catch {
      const failure = authRedirect("/auth/login?status=logout_unconfirmed");
      clearAuthCookies(request, failure);
      return failure;
    }
    clearAuthCookies(request, response);
    return response;
  } catch {
    return privateResponse(new NextResponse("Kirjautumispalvelu ei ole käytettävissä.", { status: 503 }));
  }
}
