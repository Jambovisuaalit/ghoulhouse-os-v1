import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { authForm } from "@/lib/auth/forms";
import { authRedirect, privateResponse, routeClient, sameOriginPost } from "@/lib/auth/http";
import { authConfig } from "@/lib/supabase/config";

import {
  ACTIVE_ORGANIZATION,
  loadWorkspace,
  WorkspaceConflict,
  WorkspaceDenied,
  WorkspaceUnavailable,
} from "./context";

type WorkspaceDestination =
  | "/workspace"
  | "/workspace/profile"
  | "/workspace/content"
  | "/workspace/research"
  | "/workspace/crm/overview"
  | "/auth/select-organization"
  | "/workspace/commercial/offers";

export async function workspaceMutation(
  request: NextRequest,
  work: (
    context: Awaited<ReturnType<typeof loadWorkspace>>,
    client: ReturnType<typeof routeClient>,
    form: Record<string, string>,
    response: NextResponse,
  ) => Promise<void>,
  // A resolver may return an internal destination with a query (e.g. a completion handoff);
  // it is only ever built here from server-validated values, never from a caller-supplied URL.
  destination: WorkspaceDestination | ((form: Record<string, string>, request: NextRequest) => string),
) {
  try {
    authConfig();
  } catch {
    return privateResponse(new NextResponse("Kirjautumispalvelu ei ole käytettävissä.", { status: 503 }));
  }
  const fallback = typeof destination === "function" ? "/workspace" : destination;
  const failure = (message: string, status: number) =>
    privateResponse(
      new NextResponse(
        `<!doctype html><html lang="fi"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Työtilan toiminto ei onnistunut</title></head><body><main><h1>Toimintoa ei voitu vahvistaa</h1><p role="alert">${message}</p><p><a href="${fallback}">Palaa lomakkeelle ja yritä uudelleen</a></p><p><a href="/login">Kirjaudu sisään</a></p></main></body></html>`,
        { status, headers: { "Content-Type": "text/html; charset=utf-8" } },
      ),
    );
  try {
    if (!sameOriginPost(request)) return failure("Pyyntö estetty.", 403);
    const form = await authForm(request);
    const target = typeof destination === "function" ? destination(form, request) : destination;
    const response = authRedirect(target);
    const client = routeClient(request, response);
    const context = await loadWorkspace(client, request.cookies.get(ACTIVE_ORGANIZATION)?.value);
    if (fallback !== "/auth/select-organization") {
      if (!context.organizations.length) return authRedirect("/auth/pending");
      if (!context.active) return authRedirect("/auth/select-organization");
    }
    await work(context, client, form, response);
    return response;
  } catch (error) {
    if (error instanceof WorkspaceConflict)
      return failure("Tietue on muuttunut. Päivitä näkymä ennen uutta tallennusta. Muutostasi ei tallennettu.", 409);
    if (error instanceof WorkspaceDenied) return failure("Käyttöoikeus puuttuu. Kirjaudu tarvittaessa uudelleen.", 403);
    if (error instanceof WorkspaceUnavailable)
      return failure("Tietopalvelu ei ole käytettävissä. Muutosta ei vahvistettu. Yritä uudelleen.", 503);
    // Validation failures do not logout a user or expose provider errors/values.
    return failure("Tietoja ei voitu vahvistaa. Palaa lomakkeelle ja tarkista tiedot.", 400);
  }
}
