"use client";

import { createBrowserClient } from "@supabase/ssr";

import { AUTH_COOKIE, publicAuthConfig } from "./config";

// UI state is never an authorization boundary. Server routes independently verify identity.
export function createClient() {
  const { url, key } = publicAuthConfig();
  return createBrowserClient(url, key, {
    cookieOptions: {
      name: AUTH_COOKIE,
      path: "/",
      sameSite: "lax",
      secure:
        typeof window === "undefined" ? process.env.NODE_ENV === "production" : window.location.protocol === "https:",
    },
  });
}
