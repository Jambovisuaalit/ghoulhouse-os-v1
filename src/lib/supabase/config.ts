import { z } from "zod";

const endpoint = z.url().refine((value) => {
  const url = new URL(value);
  return (
    !url.username &&
    !url.password &&
    !url.search &&
    !url.hash &&
    (url.protocol === "https:" || (url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname)))
  );
});

export function publicAuthConfig() {
  return {
    url: endpoint.parse(process.env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/$/, ""),
    key: z
      .string()
      .regex(/^sb_publishable_[A-Za-z0-9_-]+$/)
      .parse(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  };
}

export function authConfig() {
  if (process.env.GH_OS_AUTH_ENABLED !== "true") throw new Error("Auth unavailable");
  const origin = new URL(endpoint.parse(process.env.GH_OS_APP_ORIGIN)).origin;
  return { ...publicAuthConfig(), origin, secure: origin.startsWith("https:") };
}

export const AUTH_COOKIE = "gh-os-auth";

export function isAuthCookie(name: string) {
  return name === AUTH_COOKIE || name.startsWith(`${AUTH_COOKIE}.`) || name.startsWith(`${AUTH_COOKIE}-`);
}
