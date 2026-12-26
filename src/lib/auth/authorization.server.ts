// biome-ignore lint/correctness/noUndeclaredDependencies: Next.js provides and enforces this framework marker internally.
import "server-only";

export type { AuthorizationClient, Permission } from "./authorization";
// Use only a request-scoped, user-authenticated Supabase SSR client.
// Do not use a privileged client or trust the result for a later request.
export { AuthorizationDenied, PERMISSIONS, requirePermission } from "./authorization";
