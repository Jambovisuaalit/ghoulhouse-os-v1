import type { NextRequest } from "next/server";

import { tokenPassword } from "@/lib/auth/password-flows";
export async function POST(request: NextRequest) {
  return tokenPassword(request, "recovery");
}
