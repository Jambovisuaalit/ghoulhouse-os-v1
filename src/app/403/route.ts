import { statusResponse } from "@/lib/auth/status-response";

export function GET() {
  return statusResponse(403);
}
