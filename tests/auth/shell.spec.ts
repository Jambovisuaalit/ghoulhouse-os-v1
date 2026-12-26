import { expect, type Page, test } from "@playwright/test";

import { join } from "node:path";

const fixtureURL = process.env.GH_TEST_AUTH_URL;
if (!fixtureURL || new URL(fixtureURL).hostname !== "127.0.0.1") throw new Error("Local fixture required");
const control = (body: Record<string, unknown>) => {
  const payload = { ...body };
  if (body.role) payload.permissions = body.role === "management" ? ["organization.members_read"] : [];
  return fetch(`${fixtureURL}/_control`, { method: "POST", body: JSON.stringify(payload) });
};
async function openWorkspace(page: Page, role = "sales") {
  await control({ reset: true, role });
  // reset clears role, apply in a separate request deliberately.
  await control({ role });
  const account = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(account.email);
  await page.getByLabel("Salasana", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio", exact: true }).click();
  return account;
}
test("SSR permission projection and direct route deny agree; revocation and org switch refresh menu", async ({
  page,
}) => {
  const account = await openWorkspace(page, "management");
  const nav = page.getByRole("navigation", { name: "Työtilan navigaatio" });
  await expect(nav.getByRole("link", { name: "Organisaation jäsenet" })).toBeVisible();
  await nav.getByRole("link", { name: "Organisaation jäsenet" }).click();
  await expect(page.getByRole("heading", { name: "Jäsenrekisteri" })).toBeVisible();
  await expect(page.getByRole("link", { name: account.userId, exact: true })).toBeVisible();
  await control({ role: "technical" });
  const forbidden = await page.reload();
  expect(forbidden?.status()).toBe(403);
  await page.goto("/workspace");
  await expect(nav.getByRole("link", { name: "Organisaation jäsenet" })).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await page.getByLabel("Hae näkymää").fill("jäsenet");
  await expect(page.getByRole("dialog").getByRole("status")).toHaveText("0 hakutulosta");
  await page.keyboard.press("Escape");
  await control({ role: "management" });
  await page.reload();
  await page.getByText("Organisaatio", { exact: true }).first().click();
  await page.locator("#shell-organization").selectOption(account.orgB);
  await page.getByRole("button", { name: "Vaihda organisaatio", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Nykyinen organisaatio: Testiorganisaatio B");
  await expect(nav.getByRole("link", { name: "Organisaation jäsenet" })).toHaveCount(0);
  expect((await page.goto("/workspace/organization/members"))?.status()).toBe(403);
});
test("command menu keyboard search, native dialog focus, navigation and current route", async ({ page }) => {
  await openWorkspace(page);
  const trigger = page.getByRole("button", { name: /Komentovalikko/ });
  await trigger.focus();
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page.getByLabel("Hae näkymää")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.getByRole("button", { name: "Sulje", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Hae näkymää")).toBeFocused();
  await page.getByLabel("Hae näkymää").fill("profiili");
  await expect(dialog.getByRole("link")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Meta+k");
  await dialog.getByRole("link", { name: "Oma profiili", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace\/profile$/);
  await expect(
    page
      .getByRole("navigation", { name: "Työtilan navigaatio" })
      .getByRole("link", { name: "Oma profiili", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("navigation", { name: "Murupolku" })).toContainText("Oma profiili");
});
test("mobile closing stays visible, Escape returns focus, tablet and user menus remain usable", async ({ page }) => {
  await openWorkspace(page);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    if (width < 768) {
      const toggle = page.getByRole("button", { name: "Valikko", exact: true });
      await toggle.click();
      const close = page.getByRole("button", { name: "Sulje valikko", exact: true });
      const box = await close.boundingBox();
      expect(box).not.toBeNull();
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(height);
      await expect(page.locator(".gh-sidebar [aria-current]")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(toggle).toBeFocused();
      await expect(page.locator(".gh-sidebar")).not.toBeVisible();
    }
    await page.getByText("Käyttäjä", { exact: true }).click();
    await expect(page.getByRole("navigation", { name: "Käyttäjävalikko" })).toBeVisible();
    await page.getByRole("navigation", { name: "Käyttäjävalikko" }).getByRole("link", { name: "Oma profiili" }).focus();
    await page.keyboard.press("Escape");
    await expect(page.getByText("Käyttäjä", { exact: true })).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
test("permission outage and malformed result hide link and deny direct route", async ({ page }) => {
  await openWorkspace(page, "management");
  for (const state of [{ permissionUnavailable: true }, { permissionUnavailable: false, malformedPermission: true }]) {
    await control(state);
    await page.goto("/workspace");
    await expect(
      page
        .getByRole("navigation", { name: "Työtilan navigaatio" })
        .getByRole("link", { name: "Organisaation jäsenet" }),
    ).toHaveCount(0);
    expect((await page.goto("/workspace/organization/members"))?.status()).toBe(403);
  }
});
test("shell, open organization/user menus and command dialog are responsive and accessible", async ({ page }, info) => {
  await openWorkspace(page, "management");
  for (const [width, height] of [
    [1280, 800],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    for (const theme of ["light", "dark"]) {
      await page.evaluate((value) => localStorage.setItem("gh-os-theme", value), theme);
      await page.reload();
      for (const state of ["shell", "organization", "user", "command"]) {
        if (state === "organization") await page.getByText("Organisaatio", { exact: true }).first().click();
        if (state === "user") {
          await page.keyboard.press("Escape");
          await page.getByText("Käyttäjä", { exact: true }).click();
        }
        if (state === "command") {
          await page.keyboard.press("Escape");
          await page.keyboard.press("Control+k");
        }
        await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
        const violations = await page.evaluate(async () => {
          const axe = (window as unknown as { axe: { run(opts: unknown): Promise<{ violations: { id: string }[] }> } })
            .axe;
          return (
            await axe.run({
              runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
            })
          ).violations.map((x) => x.id);
        });
        expect(violations, `${width}/${theme}/${state}`).toEqual([]);
        if ((width === 1280 || width === 320) && (state === "shell" || state === "command"))
          await page.screenshot({ path: info.outputPath(`${width}-${theme}-${state}.png`) });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        if (state === "command") await page.keyboard.press("Escape");
      }
    }
  }
});

test("server-rendered shell uses own membership and one disclosure stays open", async ({ page }) => {
  const account = await openWorkspace(page, "management");
  const allowed = await page.request.get("/workspace");
  expect(allowed.status()).toBe(200);
  const html = await allowed.text();
  expect(html).toContain("Testiorganisaatio A");
  expect(html).toContain("/workspace/organization/members");
  await page.getByText("Organisaatio", { exact: true }).first().click();
  await expect(page.locator("#shell-organization")).toHaveValue(account.orgA);
  await page.getByText("Käyttäjä", { exact: true }).click();
  await expect(page.locator("#shell-organization")).not.toBeVisible();
  await expect(page.getByRole("navigation", { name: "Käyttäjävalikko" })).toBeVisible();
  await control({ role: "technical" });
  const restricted = await page.request.get("/workspace");
  expect(restricted.status()).toBe(200);
  expect(await restricted.text()).not.toContain('href="/workspace/organization/members"');
});
