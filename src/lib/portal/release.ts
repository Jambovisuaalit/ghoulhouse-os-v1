// Explicit environment gate. Production stays closed unless enabled by configuration.
export function portalPreviewEnabled(env: Record<string, string | undefined> = process.env) {
  if (env.VERCEL_ENV === "production") return env.GH_OS_CUSTOMER_PORTAL_ENABLED === "true";
  return (
    env.GH_OS_CUSTOMER_PORTAL_PREVIEW === "true" &&
    (env.VERCEL_ENV === "preview" || (!env.VERCEL_ENV && env.GH_OS_PORTAL_LOCAL_QA === "true"))
  );
}
export const PORTAL_PUBLIC_PATHS = new Set(["/portal/sign-in", "/portal/sign-in/submit", "/portal/sign-out"]);
export const PORTAL_PROTECTED_PATHS = new Set([
  "/portal",
  "/portal/onboarding",
  "/portal/onboarding/progress",
  "/portal/website",
  "/portal/social",
  "/portal/documents",
  "/portal/billing",
  "/portal/help",
]);
