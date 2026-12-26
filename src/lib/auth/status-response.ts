import { NextResponse } from "next/server";

import { privateResponse } from "./http";

export function statusResponse(status: 403 | 404) {
  const title = status === 403 ? "Käyttöoikeus puuttuu" : "Sivua tai tietuetta ei löydy";
  const message =
    status === 403 ? "Sinulla ei ole oikeutta tähän toimintoon." : "Kohdetta ei löytynyt tai sitä ei voida näyttää.";
  return privateResponse(
    new NextResponse(
      `<!doctype html><html lang="fi"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>${status} – ${title}</title></head><body><main><h1>${title}</h1><p>${message}</p><p><a href="/auth/select-organization">Valitse organisaatio</a></p><p><a href="/login">Kirjautumiseen</a></p></main></body></html>`,
      { status, headers: { "Content-Type": "text/html; charset=utf-8" } },
    ),
  );
}
