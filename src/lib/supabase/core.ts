import { type CookieMethodsServer, createServerClient } from "@supabase/ssr";

import { AUTH_COOKIE, authConfig } from "./config";

export function requestClient(cookies: CookieMethodsServer) {
  const config = authConfig();
  return createServerClient(config.url, config.key, {
    cookieOptions: { name: AUTH_COOKIE, path: "/", sameSite: "lax", secure: config.secure },
    cookies,
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(8000) }),
    },
  });
}
