import { NextResponse } from "next/server";

import { authRedirect, privateResponse } from "@/lib/auth/http";
// Unclassified PKCE codes do not establish invite/recovery purpose. Do not
// exchange or return a generic session to an activation endpoint. Existing
// token_hash email links go directly to /auth/invite or /auth/reset-password.
export async function GET(_request: Request) {
  try {
    return authRedirect("/login?status=invalid");
  } catch {
    return privateResponse(new NextResponse("Kirjautumispalvelu ei ole käytettävissä.", { status: 503 }));
  }
}
