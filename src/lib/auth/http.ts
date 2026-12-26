import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { authConfig, isAuthCookie } from "../supabase/config";
import { requestClient } from "../supabase/core";

export function privateResponse(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");
  response.headers.set("Referrer-Policy", "strict-origin");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  // Enforced baseline, deliberately no unsafe script policy or untested nonce
  // change. Full strict script CSP needs root inline-script compatibility QA.
  response.headers.set(
    "Content-Security-Policy",
    "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
  );
  return response;
}

// Fixed same-origin paths only. Never trust Host/X-Forwarded-Host/next from a caller.
export function authRedirect(path: string) {
  return privateResponse(NextResponse.redirect(new URL(path, authConfig().origin), 303));
}

export function sameOriginPost(request: NextRequest) {
  return (
    request.method === "POST" &&
    request.headers.get("origin") === authConfig().origin &&
    ["application/x-www-form-urlencoded"].some((type) => request.headers.get("content-type")?.startsWith(type)) &&
    Number(request.headers.get("content-length") ?? "0") <= 16384
  );
}

export function routeClient(request: NextRequest, response: NextResponse) {
  return requestClient({
    getAll: () => request.cookies.getAll(),
    setAll: (updates, headers) => {
      for (const { name, value, options } of updates) {
        request.cookies.set(name, value);
        response.cookies.set(name, value, options);
      }
      for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
    },
  });
}

export function clearAuthCookies(request: NextRequest, response: NextResponse) {
  for (const cookie of request.cookies.getAll()) {
    if (isAuthCookie(cookie.name) || cookie.name === "gh-os-active-organization")
      response.cookies.set(cookie.name, "", { path: "/", maxAge: 0, sameSite: "lax", secure: authConfig().secure });
  }
}
