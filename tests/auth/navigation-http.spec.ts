import { expect, test } from "@playwright/test";

import { PERMISSIONS, type Permission } from "../../src/lib/auth/authorization";
import { permittedMenuGroups, permittedRoutes } from "../../src/lib/workspace/navigation";

const fixtureURL = process.env.GH_TEST_AUTH_URL;
if (!fixtureURL || new URL(fixtureURL).hostname !== "127.0.0.1") throw new Error("Local fixture required");
const origin = "http://127.0.0.1:3100";
const headers = { Origin: origin };
const control = async (permissions: readonly Permission[]) => {
  const response = await fetch(`${fixtureURL}/_control`, {
    method: "POST",
    body: JSON.stringify({ permissions }),
  });
  expect(response.ok).toBe(true);
};

function extractNav(html: string) {
  const nav = html.match(/<nav[^>]*aria-label="Käyttäjävalikko"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  expect(nav).toBeDefined();
  if (!nav) throw new Error("Workspace menu missing");
  return [...nav.matchAll(/<section[^>]*data-menu="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)].map((match) => ({
    id: match[1],
    links: [...match[2].matchAll(/href="([^"]+)"/g)].map((link) => link[1]),
    expanded: match[2].includes('aria-expanded="true"'),
  }));
}

test("six-menu navigation HTTP rendering and permission matrix", async ({ request }) => {
  await fetch(`${fixtureURL}/_control`, { method: "POST", body: JSON.stringify({ reset: true }) });
  await control(PERMISSIONS);
  const a = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
  const login = await request.post("/auth/sign-in", {
    headers,
    form: { email: a.email, password: a.password },
    maxRedirects: 0,
  });
  expect(login.status()).toBe(303);
  expect(login.headers().location).toContain("/auth/select-organization");
  const org = await request.post("/workspace/organization", {
    headers,
    form: { organization_id: a.orgA },
    maxRedirects: 0,
  });
  expect(org.status()).toBe(303);
  expect(org.headers().location).toBe(`${origin}/workspace`);

  const combinations: readonly (readonly Permission[])[] = [
    PERMISSIONS,
    ["sales.read", "sales.create"],
    ["sales.read"],
    ["sales.create"],
    ["organization.members_read", "audit.read", "management.read"],
    ["audit.read"],
    ["finance.read"],
    ["accounts.read"],
    ["technical.read"],
    [],
  ];
  for (const permissions of combinations) {
    await control(permissions);
    const response = await request.get("/workspace");
    expect(response.status()).toBe(200);
    const rendered = extractNav(await response.text());
    expect(rendered, permissions.join(", ")).toEqual(
      permittedMenuGroups(permissions).map((group) => ({
        id: group.id,
        links: group.routes.map((route) => route.href),
        expanded: group.id === "desk",
      })),
    );
  }

  await control(PERMISSIONS);
  for (const route of permittedRoutes(PERMISSIONS)) {
    const response = await request.get(route.href);
    expect(response.status(), route.href).toBe(200);
    const body = await response.text();
    const nav = extractNav(body);
    expect(nav.find((group) => group.id === route.group)?.expanded, route.href).toBe(true);
    expect(
      (body.match(/<a[^>]*>/g) ?? []).some(
        (anchor) => anchor.includes(`href="${route.href}"`) && anchor.includes('aria-current="page"'),
      ),
      route.href,
    ).toBe(true);
  }

  // Existing deep/legacy paths resolve without being re-added to navigation.
  for (const [path, group] of [
    ["/workspace/commercial/compare", "sales"],
    ["/workspace/commercial/prices", "finance"],
    ["/workspace/commercial/contract", "accounts"],
    ["/workspace/hr/shifts", "admin"],
  ] as const) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const nav = extractNav(await response.text());
    expect(nav.find((entry) => entry.id === group)?.expanded, path).toBe(true);
    expect(nav.flatMap((entry) => entry.links)).not.toContain(path);
  }

  await control(["accounts.read"]);
  const accountPage = await request.get("/workspace/accounts/customers");
  expect(accountPage.status()).toBe(200);
  const accountBody = await accountPage.text();
  expect(accountBody).toContain("Synteettinen asiakas");
  expect(accountBody).toContain("Synteettinen palveluasiakas");
  expect(accountBody).toContain("Synteettinen julkaistu projekti");
  expect(accountBody).toContain("sopimustila täsmäytettävä");
  expect(accountBody).toContain("Synteettinen pilotti");
  expect(accountBody).toContain("Synteettinen seurantatehtävä");
  expect(accountBody).toContain("Testivastaava");
  expect(accountBody).not.toContain('href="/workspace/crm/company?id=30000000-0000-4000-8000-000000000091"');
  await control(["sales.read"]);
  const accountDenied = await request.get("/workspace/accounts/customers");
  if (accountDenied.status() === 200) {
    expect(await accountDenied.text()).toMatch(/<meta[^>]*http-equiv="refresh"[^>]*content="[^"]*url=\/403"/);
  } else {
    expect(accountDenied.status()).toBe(403);
  }
  const denied = await request.get("/workspace/commercial/generator");
  // Next can stream a guarded redirect as HTTP 200; verify the exact redirect and actual 403 target.
  if (denied.status() === 200) {
    expect(await denied.text()).toMatch(/<meta[^>]*http-equiv="refresh"[^>]*content="[^"]*url=\/403"/);
    expect((await request.get("/403")).status()).toBe(403);
  } else {
    expect(denied.status()).toBe(403);
    expect(new URL(denied.url()).pathname).toBe("/403");
  }
});
