import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { clearAuthCookies, privateResponse } from "@/lib/auth/http";
import { verifiedPasswordUser } from "@/lib/auth/session";
import { statusResponse } from "@/lib/auth/status-response";
import { authConfig } from "@/lib/supabase/config";
import { requestClient } from "@/lib/supabase/core";
import { ACTIVE_ORGANIZATION, loadWorkspace, WorkspaceDenied } from "@/lib/workspace/context";

const publicPaths = new Set([
  "/login",
  "/auth/sign-in",
  "/auth/invite",
  "/auth/confirm",
  "/auth/callback",
  "/auth/activate",
  "/auth/forgot-password",
  "/auth/recover",
  "/auth/reset-password",
  "/auth/reset-password/complete",
  "/auth/password",
  "/auth/change-password",
  "/auth/change-password/complete",
  "/auth/logout",
]);

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/portal" || request.nextUrl.pathname.startsWith("/portal/")) {
    const path = request.nextUrl.pathname;
    if (path === "/portal/sign-in" || path === "/portal/sign-in/submit") return privateResponse(NextResponse.next());
    // Only explicitly implemented customer routes may reach their own authorization checks.
    if (!["/portal", "/portal/onboarding", "/portal/onboarding/progress", "/portal/website", "/portal/social"].includes(path)) return statusResponse(404);
    // Protected pages and mutations independently verify customer access; no workspace membership is granted.
    return privateResponse(NextResponse.next());
  }
  if (request.nextUrl.pathname === "/403") return statusResponse(403);
  if (request.nextUrl.pathname === "/404") return statusResponse(404);
  const membershipPage = ["/auth/pending", "/auth/select-organization"].includes(request.nextUrl.pathname);
  if (publicPaths.has(request.nextUrl.pathname)) return privateResponse(NextResponse.next());
  if (request.nextUrl.pathname.startsWith("/auth/") && !membershipPage)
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
    if (user) {
      try {
        const context = await loadWorkspace(client, request.cookies.get(ACTIVE_ORGANIZATION)?.value);
        let destination: string | null = null;
        if (!context.organizations.length && request.nextUrl.pathname !== "/auth/pending")
          destination = "/auth/pending";
        else if (context.organizations.length && request.nextUrl.pathname === "/auth/pending")
          destination = "/auth/select-organization";
        else if (!membershipPage && !context.active && request.nextUrl.pathname !== "/workspace/organization")
          destination = "/auth/select-organization";
        if (!destination) return response;
        const next = privateResponse(NextResponse.redirect(new URL(destination, config.origin), 303));
        for (const cookie of response.cookies.getAll()) next.cookies.set(cookie);
        return next;
      } catch (error) {
        if (error instanceof WorkspaceDenied) return statusResponse(403);
        return privateResponse(
          new NextResponse("Työtilan jäsenyyksiä ei voitu varmentaa. Yritä uudelleen.", { status: 503 }),
        );
      }
    }
    const denied = privateResponse(NextResponse.redirect(new URL("/login?status=session", config.origin)));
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
  matcher: ["/portal/:path*", "/workspace/:path*", "/auth/:path*", "/login", "/403", "/404"],
};
