import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { clearAuthCookies, privateResponse } from "@/lib/auth/http";
import { verifiedPasswordUser } from "@/lib/auth/session";
import { authConfig } from "@/lib/supabase/config";
import { requestClient } from "@/lib/supabase/core";

const publicPaths = new Set([
  "/auth/login",
  "/auth/sign-in",
  "/auth/invite",
  "/auth/confirm",
  "/auth/callback",
  "/auth/activate",
  "/auth/password",
  "/auth/logout",
]);

export async function proxy(request: NextRequest) {
  if (publicPaths.has(request.nextUrl.pathname)) return privateResponse(NextResponse.next());
  if (request.nextUrl.pathname.startsWith("/auth/"))
    return privateResponse(new NextResponse("Sivua ei löydy.", { status: 404 }));
  let response = privateResponse(NextResponse.next({ request }));
  try {
    const config = authConfig();
    const client = requestClient({
      getAll: () => request.cookies.getAll(),
      setAll: (updates, headers) => {
        // Keep request and response in sync, including chunk cleanup on rotation.
        for (const { name, value } of updates) request.cookies.set(name, value);
        const previous = response.cookies.getAll();
        response = privateResponse(NextResponse.next({ request }));
        for (const cookie of previous) response.cookies.set(cookie);
        for (const { name, value, options } of updates) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    });
    const user = await verifiedPasswordUser(client);
    if (user) return response;
    const denied = privateResponse(NextResponse.redirect(new URL("/auth/login?status=session", config.origin)));
    clearAuthCookies(request, denied);
    for (const cookie of response.cookies.getAll())
      denied.cookies.set(cookie.name, "", { path: "/", maxAge: 0, secure: config.secure, sameSite: "lax" });
    return denied;
  } catch {
    // No configured identity provider means no application access, including previews.
    return privateResponse(new NextResponse("Kirjautumispalvelu ei ole käytettävissä.", { status: 503 }));
  }
}

export const config = {
  matcher: ["/workspace/:path*", "/auth/:path*"],
};
