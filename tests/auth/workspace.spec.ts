import { expect, type Page, test } from "@playwright/test";

import { randomBytes } from "node:crypto";
import { join } from "node:path";

const fixtureURL = process.env.GH_TEST_AUTH_URL;
if (!fixtureURL || new URL(fixtureURL).hostname !== "127.0.0.1") throw new Error("Local fixture required");
const fixture = () => fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
const control = (body: Record<string, unknown>) =>
  fetch(`${fixtureURL}/_control`, { method: "POST", body: JSON.stringify(body) });
async function signIn(page: Page) {
  const account = await fixture();
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(account.email);
  await page.getByLabel("Salasana", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Kirjaudu sisään" }).click();
  await expect(page).toHaveURL(/\/auth\/select-organization$/);
  return account;
}

test.beforeEach(async () => {
  await control({ reset: true });
});

test("choose own organization, switch, edit own profile and sign out", async ({ page, context }) => {
  const account = await signIn(page);
  await expect(page.getByLabel("Organisaatio", { exact: true }).locator("option")).toHaveCount(3);
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio" }).click();
  await expect(page.getByRole("status")).toContainText("Testiorganisaatio A");
  const active = (await context.cookies()).find((cookie) => cookie.name === "gh-os-active-organization");
  expect(active?.httpOnly).toBe(true);
  await page.reload();
  await expect(page.getByRole("status")).toContainText("Testiorganisaatio A");
  await page.locator(".gh-workspace-org summary").click();
  await page.locator(".gh-workspace-org select").selectOption(account.orgB);
  await page.locator(".gh-workspace-org").getByRole("button", { name: "Vaihda", exact: true }).click();
  await page.goto("/auth/select-organization");
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgB);
  await page.getByRole("button", { name: "Vaihda organisaatio" }).click();
  await expect(page.getByRole("status")).toContainText("Testiorganisaatio B");
  const nav = page.getByRole("navigation", { name: "Käyttäjävalikko", exact: true });
  await nav.getByRole("button", { name: "Hallinta", exact: true }).click();
  await nav.getByRole("link", { name: "Oma profiili", exact: true }).click();
  const name = `QA ${randomBytes(5).toString("hex")}`;
  await page.getByLabel("Näyttönimi", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Tallenna näyttönimi" }).click();
  await expect(page.getByRole("status")).toHaveText("Näyttönimi tallennettiin.");
  await page.reload();
  await expect(page.getByLabel("Näyttönimi", { exact: true })).toHaveValue(name);
  await expect(page.getByRole("navigation", { name: "Työtilan sijainti" })).toContainText("Oma profiili");
  await expect(page.getByRole("navigation", { name: "Murupolku", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Kirjaudu ulos" }).click();
  expect(
    (await context.cookies()).filter((cookie) => cookie.name.startsWith("gh-os-") && cookie.name !== "gh-os-theme"),
  ).toHaveLength(0);
});

test("foreign organization and cross-origin selection denied; revocation rechecked", async ({ page, context }) => {
  const account = await signIn(page);
  const foreign = await page.request.post("/workspace/organization", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: { organization_id: account.foreignOrg },
    maxRedirects: 0,
  });
  expect(foreign.status()).toBe(403);
  const csrf = await page.request.post("/workspace/organization", {
    headers: { Origin: "https://example.invalid" },
    form: { organization_id: account.orgA },
    maxRedirects: 0,
  });
  expect(csrf.status()).toBe(403);
  await context.addCookies([
    { name: "gh-os-active-organization", value: account.foreignOrg, url: "http://127.0.0.1:3100" },
  ]);
  await page.goto("/workspace");
  await expect(page).toHaveURL(/\/auth\/select-organization$/);
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio" }).click();
  await control({ suspendedA: true });
  await page.reload();
  await expect(page.getByLabel("Organisaatio", { exact: true }).locator("option")).toHaveCount(2);
  await expect(page.getByRole("status")).not.toContainText("Testiorganisaatio A");
  const revoked = await page.request.post("/workspace/organization", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: { organization_id: account.orgA },
    maxRedirects: 0,
  });
  expect(revoked.status()).toBe(403);
});

test("empty membership, missing profile and data outage are distinct safe states", async ({ page }) => {
  await signIn(page);
  await control({ noMemberships: true });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Jäsenyys odottaa hyväksyntää" })).toBeVisible();
  await expect(page.getByLabel("Organisaatio", { exact: true })).toHaveCount(0);
  await page.goto("/workspace/profile");
  await expect(page).toHaveURL(/\/auth\/pending$/);
  await control({ noMemberships: false, dataUnavailable: true });
  const failure = await page.goto("/workspace");
  expect(failure?.status()).toBe(503);
  await control({ dataUnavailable: false });
  await page.goto("/auth/select-organization");
  await expect(page.getByLabel("Organisaatio", { exact: true })).toBeVisible();
});

test("server validation and empty write response never claim successful save", async ({ page }) => {
  const account = await signIn(page);
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio" }).click();
  const response = await page.request.post("/workspace/profile/save", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: { display_name: "   " },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(400);
  await control({ emptyWrites: true });
  const missing = await page.request.post("/workspace/profile/save", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: { display_name: "Test update" },
    maxRedirects: 0,
  });
  expect(missing.status()).toBe(503);
});

test("responsive workspace, profile and settings are labelled and accessible", async ({ page }) => {
  const account = await signIn(page);
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio" }).click();
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    for (const path of ["/workspace", "/workspace/profile", "/workspace/settings"]) {
      for (const theme of ["light", "dark"]) {
        await page.goto(path);
        await page.evaluate((value) => localStorage.setItem("gh-os-theme", value), theme);
        await page.reload();
        await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
        const issues = await page.evaluate(async () => {
          const axe = (
            window as unknown as { axe: { run(options: unknown): Promise<{ violations: { id: string }[] }> } }
          ).axe;
          return (
            await axe.run({
              runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
            })
          ).violations.map((x) => x.id);
        });
        expect(issues).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      }
    }
  }
});

test("member directory displays active names and denies sales and foreign cards", async ({ page }) => {
  await control({ directoryData: true, permissions: ["organization.members_read", "management.read"] });
  const account = await signIn(page);
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio" }).click();
  await page.goto("/workspace/organization/members");
  const table = page.getByRole("table");
  await expect(table.getByRole("row")).toHaveCount(5);
  for (const [id, name] of [
    [account.userId, account.displayName],
    [account.directoryPeer, "Testijäsen Myynti"],
    [account.directoryPeer2, "Testijäsen Johto"],
  ]) {
    await expect(table.getByRole("row").filter({ hasText: id })).toContainText(name);
    await table.getByRole("link", { name: id, exact: true }).click();
    await expect(page.locator("dl").getByText(name, { exact: true })).toBeVisible();
    await page.goto("/workspace/organization/members");
  }
  await expect(table.getByRole("row").filter({ hasText: account.directorySuspended })).toContainText("Ei saatavilla");
  await table.getByRole("link", { name: account.directorySuspended, exact: true }).click();
  await expect(page.locator("dl").getByText("Ei saatavilla", { exact: true })).toBeVisible();
  await page.goto(`/workspace/organization/member/${account.directoryForeign}`);
  await expect(page).toHaveURL(/\/404$/);
  await control({ directoryUnavailable: true });
  await page.goto("/workspace/organization/members");
  await expect(page.getByRole("alert").filter({ hasText: "Tietoja ei voitu ladata" })).toBeVisible();
  await control({
    directoryUnavailable: false,
    permissions: ["organization.members_read", "management.read", "sales.read", "sales.create"],
  });
  await page.goto("/workspace/organization/members");
  await expect(table.getByText("Testijäsen Myynti", { exact: true })).toBeVisible();
  await expect(table.getByText("Testijäsen Johto", { exact: true })).toBeVisible();
  await control({ permissions: ["sales.read", "sales.create"] });
  await page.goto("/workspace/organization/members");
  await expect(page).toHaveURL(/\/403$/);
  await page.goto(`/workspace/organization/member/${account.directoryPeer}`);
  await expect(page).toHaveURL(/\/403$/);
  await page.goto("/workspace/profile");
  await expect(page.getByLabel("Näyttönimi", { exact: true })).toHaveValue(account.displayName);
});
