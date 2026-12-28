import type { NextRequest } from "next/server";

import { tokenPassword } from "@/lib/auth/password-flows";
// Legacy URL retained, but ONLY an unconsumed, unexpired invite token authorizes it.
export async function POST(request: NextRequest) {
  return tokenPassword(request, "invite");
}
