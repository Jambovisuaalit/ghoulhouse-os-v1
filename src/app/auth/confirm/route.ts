// Backward-compatible POST endpoint requires the same complete, token-bound form.
// Token-only confirmation can no longer mint a reusable activation session.
export { POST } from "../password/route";
