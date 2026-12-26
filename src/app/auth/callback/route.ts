import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { authRedirect, privateResponse, routeClient } from "@/lib/auth/http";
import { assertInviteOnly, verifiedIdentity } from "@/lib/auth/session";

// Only PKCE authorization codes. Invite emails use the explicit POST-confirmation page.
// No implicit tokens, provider errors, returnTo or caller-controlled redirects are accepted.
export async function GET(request: NextRequest) {
  try {
    const response = authRedirect("/auth/invite?activate=true");
    try {
      const params = request.nextUrl.searchParams;
      const code = params.get("code");
      if (
        !code ||
        code.length > 2048 ||
        params.getAll("code").length !== 1 ||
        [...params.keys()].some((key) => key !== "code")
      )
        throw new Error("Invalid callback");
      await assertInviteOnly();
      const client = routeClient(request, response);
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (error || !(await verifiedIdentity(client))) throw new Error("Invalid callback");
      return response;
    } catch {
      const failure = authRedirect("/login?status=invalid");
      // Do not let a cross-site GET to an invalid callback log out an existing session.
      // Uncommitted cookies from a failed exchange are intentionally not returned.
      return failure;
    }
  } catch {
    return privateResponse(new NextResponse("Kirjautumispalvelu ei ole käytettävissä.", { status: 503 }));
  }
}
