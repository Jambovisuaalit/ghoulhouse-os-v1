import { expect, test } from "@playwright/test";

import { randomBytes } from "node:crypto";
import { join } from "node:path";

const fixtureURL = process.env.GH_TEST_AUTH_URL;
if (!fixtureURL || new URL(fixtureURL).hostname !== "127.0.0.1") throw new Error("Local fixture required");
const fixture = () => fetch(`${fixtureURL}/_fixture`).then((response) => response.json());
const control = (body: Record<string, unknown>) =>
  fetch(`${fixtureURL}/_control`, { method: "POST", body: JSON.stringify(body) });

test.beforeEach(async () => {
  await control({ reset: true });
});

test("signed out and forged cookies never reveal the workspace", async ({ page, context }) => {
  await context.addCookies([{ name: "gh-os-auth", value: "invalid", url: "http://127.0.0.1:3100" }]);
  await page.goto("/workspace");
  await expect(page).toHaveURL(/\/login\?status=session$/);
  await expect(page.getByRole("heading", { name: "Kirjaudu sisään" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Valitse työtilan organisaatio", exact: true })).toHaveCount(0);
});

test("password login, responsive protected page and logout", async ({ page, context }) => {
  const account = await fixture();
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(account.email);
  await page.getByLabel("Salasana", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Kirjaudu sisään" }).click();
  await expect(page).toHaveURL(/\/auth\/select-organization$/);
  await expect(page.getByRole("heading", { name: "Valitse työtilan organisaatio", level: 1 })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Kirjaudu ulos" }).click();
  await expect(page).toHaveURL(/status=signedout$/);
  expect(
    (await context.cookies()).filter((cookie) => cookie.name.startsWith("gh-os-auth") && cookie.value),
  ).toHaveLength(0);
  await page.goto("/workspace");
  await expect(page).toHaveURL(/\/login/);
});

test("invite is not consumed by GET, activation requires password login, replay denied", async ({ page }) => {
  const account = await fixture();
  await page.goto(`/auth/invite?token_hash=${account.invite}&type=invite`);
  await page.reload();
  expect((await fixture()).consumed).toBe(false);
  const password = randomBytes(24).toString("base64url");
  await page.getByLabel("Uusi salasana", { exact: true }).fill(password);
  await page.getByLabel("Salasana uudelleen", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Hyväksy kutsu ja aseta salasana", exact: true }).click();
  await expect(page).toHaveURL(/status=activated$/);
  expect((await page.context().cookies()).some((c) => c.name.startsWith("gh-os-auth") && c.value)).toBe(false);
  await page.goto("/workspace");
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Sähköposti", { exact: true }).fill(account.email);
  await page.getByLabel("Salasana", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await expect(page).toHaveURL(/\/auth\/select-organization$/);
  await page.goto(`/auth/invite?token_hash=${account.invite}&type=invite`);
  await page.getByLabel("Uusi salasana", { exact: true }).fill(password);
  await page.getByLabel("Salasana uudelleen", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Hyväksy kutsu ja aseta salasana", exact: true }).click();
  await expect(page).toHaveURL(/status=invalid$/);
});

test("expired session refresh rotates cookies and cannot be cached", async ({ page, context }) => {
  const account = await fixture();
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(account.email);
  await page.getByLabel("Salasana", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Kirjaudu sisään" }).click();
  await expect(page).toHaveURL(/\/auth\/select-organization$/);
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio" }).click();
  await expect(page).toHaveURL(/\/workspace$/);
  const cookies = (await context.cookies())
    .filter((cookie) => cookie.name === "gh-os-auth" || /^gh-os-auth\.\d+$/.test(cookie.name))
    .sort((a, b) => a.name.localeCompare(b.name));
  const encoded = cookies.map((cookie) => cookie.value).join("");
  const session = JSON.parse(Buffer.from(encoded.replace(/^base64-/, ""), "base64url").toString());
  const previousRefresh = session.refresh_token;
  session.expires_at = Math.floor(Date.now() / 1000) - 60;
  await context.clearCookies();
  await context.addCookies([
    {
      name: "gh-os-auth",
      value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
      url: "http://127.0.0.1:3100",
    },
  ]);
  const response = await page.goto("/auth/select-organization");
  await expect(page).toHaveURL(/\/auth\/select-organization$/);
  expect(response?.headers()["cache-control"]).toContain("no-store");
  expect((await fixture()).refreshCount).toBeGreaterThan(0);
  const refreshed = (await context.cookies())
    .filter((cookie) => cookie.name === "gh-os-auth" || /^gh-os-auth\.\d+$/.test(cookie.name))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((cookie) => cookie.value)
    .join("");
  expect(JSON.parse(Buffer.from(refreshed.replace(/^base64-/, ""), "base64url").toString()).refresh_token).not.toBe(
    previousRefresh,
  );
});

test("revoked identity and upstream outage deny an existing session", async ({ page }) => {
  const account = await fixture();
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(account.email);
  await page.getByLabel("Salasana", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Kirjaudu sisään" }).click();
  await expect(page).toHaveURL(/\/auth\/select-organization$/);
  await control({ revoked: true });
  await page.reload();
  await expect(page).toHaveURL(/\/login/);
  await control({ unavailable: true });
  await page.goto("/login");
  await expect(page.getByRole("alert").filter({ hasText: "Kirjautumispalvelu" })).toContainText("ei ole käytettävissä");
  await expect(page.getByRole("button", { name: "Kirjaudu sisään" })).toBeDisabled();
});

test("cross-origin login and open redirects are blocked; signup stays closed", async ({ request }) => {
  const response = await request.post("/auth/sign-in", {
    headers: { Origin: "https://example.invalid" },
    form: { email: "nobody@example.invalid", password: randomBytes(12).toString("hex") },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(403);
  const callback = await request.get("/auth/callback?code=invalid&next=https://example.invalid", { maxRedirects: 0 });
  expect(callback.headers().location).toBe("http://127.0.0.1:3100/login?status=invalid");
  expect((await request.post("/auth/signup", { form: {}, maxRedirects: 0 })).status()).not.toBe(200);
  const direct = await fetch(`${fixtureURL}/auth/v1/signup`, { method: "POST", body: "{}" });
  expect(direct.status).toBe(422);
  await control({ disable_signup: false });
  const denied = await request.get("/login");
  expect(await denied.text()).toContain("Kirjautumispalvelu ei ole käytettävissä");
});

test("login page is usable at 320px and has labelled inputs and visible focus", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/login");
  await expect(page.getByLabel("Sähköposti", { exact: true })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Siirry sisältöön" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Sähköposti", { exact: true })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("@disabled missing activation flag denies application access", async ({ page }) => {
  const response = await page.goto("/workspace");
  expect(response?.status()).toBe(503);
  await page.goto("/login");
  await expect(page.getByRole("alert").filter({ hasText: "Kirjautumispalvelu" })).toContainText("ei ole käytettävissä");
  await expect(page.getByRole("button", { name: "Kirjaudu sisään" })).toBeDisabled();
});

test("login accessibility in four viewports and both themes", async ({ page }) => {
  for (const [width, height] of [
    [1920, 1080],
    [768, 1024],
    [390, 844],
    [320, 800],
  ]) {
    await page.setViewportSize({ width, height });
    for (const theme of ["light", "dark"]) {
      await page.goto("/login");
      await page.evaluate((value) => localStorage.setItem("gh-os-theme", value), theme);
      await page.goto("/login");
      await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
      const violations = await page.evaluate(async () => {
        const axe = (window as unknown as { axe: { run(options: unknown): Promise<{ violations: { id: string }[] }> } })
          .axe;
        return (
          await axe.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })
        ).violations.map((issue) => issue.id);
      });
      expect(violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
});

test("domain entry opens authentication, then existing member workspace with no invitation timestamp", async ({
  page,
}) => {
  await control({ invited: false, permissions: ["sales.read"] });
  const account = await fixture();
  await page.goto("/");
  await expect(page).toHaveURL(/\/login\?status=session$/);
  await page.getByLabel("Sähköposti", { exact: true }).fill(account.email);
  await page.getByLabel("Salasana", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await expect(page).toHaveURL(/\/auth\/select-organization$/);
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace$/);
  const nav = page.getByRole("navigation", { name: "Käyttäjävalikko", exact: true });
  await nav.getByRole("button", { name: "CRM", exact: true }).click();
  await expect(nav.getByRole("link", { name: "Yritysrekisteri", exact: true })).toBeVisible();
  await expect(nav.locator('a[href^="/workspace/finance/"]')).toHaveCount(0);
  await page.goto("/");
  await expect(page).toHaveURL(/\/workspace$/);
  await control({ noMemberships: true });
  await page.reload();
  await expect(page).toHaveURL(/\/auth\/pending$/);
});
