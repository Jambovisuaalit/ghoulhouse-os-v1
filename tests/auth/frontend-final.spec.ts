import { expect, test } from "@playwright/test";

import { accountSections } from "../../src/lib/accounts/registry";
import { assetSections } from "../../src/lib/assets/registry";
import { PERMISSIONS } from "../../src/lib/auth/authorization";
import { commercialSections } from "../../src/lib/commercial/registry";
import { crmSections } from "../../src/lib/crm/registry";
import { dashboards } from "../../src/lib/dashboard/registry";
import { financeSections } from "../../src/lib/finance/registry";
import { academySections, hrSections } from "../../src/lib/hr/registry";
import { productionSections } from "../../src/lib/production/registry";
import { projectSections } from "../../src/lib/projects/registry";
import { adminSections, reports } from "../../src/lib/reporting/registry";
import { salesSections } from "../../src/lib/sales/registry";
import { join } from "node:path";

const fixtureURL = process.env.GH_TEST_AUTH_URL;
if (!fixtureURL || new URL(fixtureURL).hostname !== "127.0.0.1") throw new Error("Local fixture required");
const control = (body: Record<string, unknown>) =>
  fetch(`${fixtureURL}/_control`, { method: "POST", body: JSON.stringify(body) });
const routes = [
  "/workspace",
  "/workspace/crm/overview",
  "/workspace/sales/overview",
  "/workspace/commercial/catalog",
  "/workspace/accounts/overview",
  "/workspace/projects/overview",
  "/workspace/production/overview",
  "/workspace/assets/grid",
  "/workspace/finance/overview",
  "/workspace/hr/overview",
  "/workspace/academy/overview",
  "/workspace/reports/ceo",
  "/workspace/admin/health",
  "/workspace/organization/overview",
  "/workspace/profile",
  "/workspace/settings",
];
const sizes = [
  [1920, 1080],
  [1440, 900],
  [1280, 800],
  [768, 1024],
  [390, 844],
  [360, 800],
] as const;
for (const [width, height] of sizes) {
  for (const theme of ["light", "dark"]) {
    test(`module smoke ${width}x${height} ${theme}`, async ({ page }, info) => {
      await control({ reset: true, permissions: [] });
      await control({ permissions: PERMISSIONS });
      const account = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
      await page.setViewportSize({ width, height });
      await page.goto("/login");
      await page.getByLabel("Sähköposti", { exact: true }).fill(account.email);
      await page.getByLabel("Salasana", { exact: true }).fill(account.password);
      await page.getByRole("button", { name: "Kirjaudu sisään" }).click();
      await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
      await page.getByRole("button", { name: "Vaihda organisaatio" }).click();
      await page.evaluate((t) => localStorage.setItem("gh-os-theme", t), theme);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      for (const path of routes) {
        const response = await page.goto(path);
        const name = path.replaceAll("/", "-").slice(1);
        await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true });
        expect.soft(response?.status(), path).toBe(200);
        expect.soft(new URL(page.url()).pathname, path).toBe(path);
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(true);
        expect
          .soft(await page.evaluate(() => document.documentElement.classList.contains("dark")), path)
          .toBe(theme === "dark");
        await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
        const issues = await page.evaluate(async () => {
          const axe = (
            window as unknown as { axe: { run(options: unknown): Promise<{ violations: { id: string }[] }> } }
          ).axe;
          return (
            await axe.run({
              runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
            })
          ).violations.map((v) => v.id);
        });
        expect.soft(issues, path).toEqual([]);
      }
      expect(errors).toEqual([]);
      await control({ permissions: [] });
      for (const path of [
        "/workspace/hr/overview",
        "/workspace/finance/overview",
        "/workspace/admin/health",
        "/workspace/reports/ceo",
      ]) {
        await page.goto(path);
        await expect.soft(page).toHaveURL(/\/403$/);
      }
      for (const path of ["/portal", "/portal/approvals"]) {
        expect((await page.request.get(path)).status()).toBe(404);
      }
    });
  }
}

const subroutes = [
  ...accountSections.map(([id]) => `/workspace/accounts/${id}`),
  ...assetSections.map(([id]) => `/workspace/assets/${id}`),
  ...commercialSections.map(([id]) => `/workspace/commercial/${id}`),
  ...crmSections.map(([id]) => `/workspace/crm/${id}`),
  ...financeSections.map(([id]) => `/workspace/finance/${id}`),
  ...hrSections.map(([id]) => `/workspace/hr/${id}`),
  ...productionSections.map(([id]) => `/workspace/production/${id}`),
  ...projectSections.map(([id]) => `/workspace/projects/${id}`),
  ...salesSections.map(([id]) => `/workspace/sales/${id}`),
  ...academySections.map(([id]) => `/workspace/academy/${id}`),
  ...reports.map(([id]) => `/workspace/reports/${id}`),
  ...adminSections.map(([id]) => `/workspace/admin/${id}`),
  ...dashboards.map((d) => `/workspace/dashboard/${d.id}`),
  ...["overview", "members", "invites", "roles", "permissions", "pending", "audit"].map(
    (id) => `/workspace/organization/${id}`,
  ),
];
test("registered subroutes resolve for authorized fixture", async ({ page }) => {
  await control({ reset: true });
  await control({ permissions: PERMISSIONS });
  const account = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(account.email);
  await page.getByLabel("Salasana", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Kirjaudu sisään" }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio" }).click();
  for (const path of new Set(subroutes)) {
    await page.goto("about:blank");
    const response = await page.goto(path);
    // Existing legacy alias and academy release gate remain unchanged.
    const expectedPath =
      path === "/workspace/sales/queue"
        ? "/workspace/crm/queue"
        : path === "/workspace/academy/trainer"
          ? "/403"
          : path;
    if (expectedPath === path) expect.soft(response?.status(), path).toBe(200);
    await expect.soft(page, path).toHaveURL(new RegExp(`${expectedPath}$`));
    if (expectedPath === "/403") expect.soft((await page.request.get("/403")).status()).toBe(403);
  }
});

test("permission isolation and immediate revocation on the same session", async ({ page }) => {
  await control({ reset: true });
  const account = await fetch(`${fixtureURL}/_fixture`).then((response) => response.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(account.email);
  await page.getByLabel("Salasana", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Kirjaudu sisään" }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio" }).click();
  const cases = [
    ["hr.read", "/workspace/hr/overview", "Henkilöstö"],
    ["finance.read", "/workspace/finance/overview", "Talous"],
    ["technical.read", "/workspace/admin/health", "Järjestelmänhallinta"],
    ["management.read", "/workspace/reports/ceo", "Raportointi"],
  ] as const;
  for (const [permission, allowedPath] of cases) {
    expect((await control({ permissions: [permission] })).ok).toBe(true);
    for (const [, path, navigation] of cases) {
      await page.goto(path);
      if (path === allowedPath || (permission === "management.read" && path === "/workspace/finance/overview")) {
        await expect(page).toHaveURL(new RegExp(`${path}$`));
        // Authorized legacy direct URL still works; its incomplete module navigation stays hidden.
        await expect(page.getByRole("navigation", { name: navigation, exact: true })).toHaveCount(0);
      } else {
        await expect(page).toHaveURL(/\/403$/);
        await expect(page.getByRole("heading", { name: "Käyttöoikeus puuttuu" })).toBeVisible();
        await expect(page.getByRole("navigation", { name: navigation, exact: true })).toHaveCount(0);
      }
    }
    expect((await control({ permissions: [] })).ok).toBe(true);
    await page.goto(allowedPath);
    await expect(page).toHaveURL(/\/403$/);
    await expect(page.getByRole("heading", { name: "Käyttöoikeus puuttuu" })).toBeVisible();
  }
});

test("operational navigation excludes incomplete views and duplicate sections at full permissions", async ({
  page,
}, info) => {
  await control({ reset: true });
  await control({ permissions: PERMISSIONS });
  const account = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(account.email);
  await page.getByLabel("Salasana", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Kirjaudu sisään" }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio" }).click();

  const hiddenModules =
    /\/workspace\/(?:accounts\/(?!customers$)|finance\/(?!overview$)|(?:projects|production|assets|hr|reports|admin|dashboard|academy)\/)/;
  const sidebar = page.getByRole("navigation", { name: "Käyttäjävalikko", exact: true });
  expect(await sidebar.locator(".gh-nav-parent").allTextContents()).toEqual([
    "Työpöytä",
    "CRM",
    "Myynti",
    "Asiakkuudet",
    "Talous",
    "Hallinta",
  ]);
  const sidebarLinks = await sidebar
    .locator("a[href]")
    .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  expect(sidebarLinks.filter((href) => href && hiddenModules.test(href))).toEqual([]);
  expect(sidebarLinks).toContain("/workspace/crm/companies");
  expect(sidebarLinks).toContain("/workspace/accounts/customers");
  expect(sidebarLinks).toContain("/workspace/finance/overview");
  expect(sidebarLinks).toContain("/workspace/commercial/offers");
  await sidebar.getByRole("button", { name: "CRM", exact: true }).click();
  await expect(sidebar.getByRole("button", { name: "CRM", exact: true })).toHaveAttribute("aria-expanded", "true");
  await expect(sidebar.getByRole("link", { name: "Yritysrekisteri", exact: true })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Tarjoukset", exact: true })).toHaveCount(0);
  const roleSwitch = page.getByRole("navigation", { name: "Roolikohtaiset työpöydät" });
  await expect(roleSwitch.getByRole("link", { name: "Johto", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(roleSwitch.getByRole("link", { name: "Asiakkuudet", exact: true })).toBeVisible();
  await expect(roleSwitch.getByRole("link", { name: "Myynti", exact: true })).toBeVisible();

  await page.getByRole("button", { name: /Haku Ctrl/ }).click();
  const palette = page.getByRole("dialog", { name: "Siirry näkymään" });
  expect(
    (await palette.getByRole("link").evaluateAll((links) => links.map((a) => a.getAttribute("href")))).filter(
      (href) => href && hiddenModules.test(href),
    ),
  ).toEqual([]);
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Avaa navigaatio" }).click();
  const mobile = page.getByRole("dialog", { name: "Navigaatio", exact: true });
  expect(await mobile.locator(".gh-nav-parent").allTextContents()).toEqual([
    "Työpöytä",
    "CRM",
    "Myynti",
    "Asiakkuudet",
    "Talous",
    "Hallinta",
  ]);
  expect(
    (await mobile.locator("a[href]").evaluateAll((links) => links.map((a) => a.getAttribute("href")))).filter(
      (href) => href && hiddenModules.test(href),
    ),
  ).toEqual([]);
  await mobile.getByRole("button", { name: "Myynti", exact: true }).click();
  await mobile.getByRole("link", { name: "Tarjoukset", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace\/commercial\/offers$/);
  await expect(mobile).not.toBeVisible();
  await expect(page.locator("#workspace-content")).toBeFocused();
  await page.getByRole("button", { name: "Avaa navigaatio" }).click();
  await expect(mobile.getByRole("button", { name: "Myynti", exact: true })).toHaveAttribute("aria-expanded", "true");
  await expect(mobile.getByRole("link", { name: "Tarjoukset", exact: true })).toHaveAttribute("aria-current", "page");
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(mobile).not.toBeVisible();

  await page.goto("/workspace/accounts/customers");
  await expect(page.getByRole("heading", { name: "Synteettinen asiakas", exact: true })).toBeVisible();
  await expect(page.getByText("Synteettinen pilotti", { exact: false })).toBeVisible();
  await page.screenshot({ path: info.outputPath("active-accounts-desktop.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("active-accounts-mobile.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.goto("/workspace/finance/overview");
  await expect(page.getByText("Tarjouskanta", { exact: true })).toBeVisible();
  await expect(page.getByText("Maksetut laskut", { exact: true })).toBeVisible();
  await expect(page.getByText("Avoimet saatavat", { exact: true })).toBeVisible();
  await expect(page.getByText("Laskutettu myynti", { exact: true })).toBeVisible();
  await expect(page.getByText("Allekirjoitettu sopimuskanta", { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("finance-overview-desktop.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("finance-overview-mobile.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.goto("/workspace/commercial/offers");
  const commercial = page.getByRole("navigation", { name: "Kaupallinen järjestelmä" });
  expect(await commercial.getByRole("link").evaluateAll((links) => links.map((a) => a.getAttribute("href")))).toEqual([
    "/workspace/commercial/catalog",
    "/workspace/commercial/offers",
    "/workspace/commercial/generator",
    "/workspace/commercial/contracts",
  ]);
  await page.goto("/workspace/organization/members");
  const organization = page.getByRole("navigation", { name: "Organisaatiohallinta" });
  expect(await organization.getByRole("link").evaluateAll((links) => links.map((a) => a.getAttribute("href")))).toEqual(
    [
      "/workspace/organization/overview",
      "/workspace/organization/members",
      "/workspace/organization/roles",
      "/workspace/organization/permissions",
      "/workspace/organization/audit",
    ],
  );

  const previous = await page.goto("/workspace/commercial/compare");
  expect(previous?.status()).toBe(200);
  expect(new URL(page.url()).pathname).toBe("/workspace/commercial/compare");
  const legacy = await page.goto("/workspace/hr/shifts");
  expect(legacy?.status()).toBe(200);
  await expect(page.getByRole("navigation", { name: "Henkilöstö", exact: true })).toHaveCount(0);
  await control({ permissions: [] });
  await page.goto("/workspace/hr/shifts");
  await expect(page).toHaveURL(/\/403$/);
});
