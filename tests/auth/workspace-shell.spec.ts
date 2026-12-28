import { expect, test } from "@playwright/test";

import { join } from "node:path";

const url = process.env.GH_TEST_AUTH_URL;
if (!url || new URL(url).hostname !== "127.0.0.1") throw Error("Local fixture required");
test.beforeEach(async ({ page }) => {
  await fetch(`${url}/_control`, { method: "POST", body: JSON.stringify({ reset: true }) });
  await fetch(`${url}/_control`, {
    method: "POST",
    body: JSON.stringify({ permissions: ["sales.read", "sales.create"] }),
  });
  const a = await fetch(`${url}/_fixture`).then((r) => r.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(a.email);
  await page.getByLabel("Salasana", { exact: true }).fill(a.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(a.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio", exact: true }).click();
});
test("grouped permission nav and command palette close with Escape and restore trigger focus", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "Käyttäjävalikko", exact: true });
  await nav.getByRole("button", { name: "CRM", exact: true }).click();
  await expect(nav.getByRole("link", { name: "Yritysrekisteri", exact: true })).toBeVisible();
  await expect(nav.locator('a[href^="/workspace/finance/"]')).toHaveCount(0);
  await page.getByRole("button", { name: /Haku Ctrl/ }).click();
  const command = page.getByRole("dialog", { name: "Siirry näkymään" });
  await expect(command).toBeVisible();
  await command.getByLabel("Hae näkymää").fill("sopim");
  await expect(command.getByRole("link", { name: "Sopimusluonnokset", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(command).not.toBeVisible();
  await expect(page.getByRole("button", { name: /Haku Ctrl/ })).toBeFocused();
});
test("mobile drawer closes with Escape and moves focus to content after actual link navigation", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const trigger = page.getByRole("button", { name: "Avaa navigaatio" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Navigaatio", exact: true });
  await expect(dialog.getByRole("button", { name: "Sulje navigaatio" })).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole("link", { name: "Omat tehtävät", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace\/tasks$/);
  await expect(page.locator("#workspace-content")).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test("dirty profile is protected on in-app navigation; cancelling preserves entered value", async ({ page }) => {
  await page.goto("/workspace/profile");
  await page.getByLabel("Näyttönimi", { exact: true }).fill("Tallentamaton nimi");
  page.once("dialog", (dialog) => dialog.dismiss());
  const nav = page.getByRole("navigation", { name: "Käyttäjävalikko", exact: true });
  await nav.getByRole("button", { name: "Työpöytä", exact: true }).click();
  await nav.getByRole("link", { name: "Yleiskatsaus", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace\/profile$/);
  await expect(page.getByLabel("Näyttönimi", { exact: true })).toHaveValue("Tallentamaton nimi");
});
test("mobile drawer and global search states have no axe violations in both themes", async ({ page }, info) => {
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => localStorage.setItem("gh-os-theme", t), theme);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/workspace/search?q=Example");
    await page.getByRole("button", { name: "Avaa navigaatio" }).click();
    await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
    const issues = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run(options: unknown): Promise<{ violations: { id: string }[] }> } })
        .axe;
      return (
        await axe.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })
      ).violations.map((v) => v.id);
    });
    expect(issues).toEqual([]);
    await page.screenshot({ path: info.outputPath(`mobile-nav-${theme}.png`), fullPage: true });
    await page.keyboard.press("Escape");
  }
});

test("brand primitives and control contract stay consistent in both themes and mobile sizes", async ({
  page,
}, info) => {
  for (const theme of ["light", "dark"]) {
    for (const width of [320, 1280]) {
      await page.evaluate((t) => localStorage.setItem("gh-os-theme", t), theme);
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/workspace/profile");
      const styles = await page.evaluate(() => {
        const root = getComputedStyle(document.documentElement);
        const hex = (token: string) => {
          const value = root.getPropertyValue(token).trim().toLowerCase();
          return /^#[0-9a-f]{3}$/.test(value) ? "#" + [...value.slice(1)].map((char) => char + char).join("") : value;
        };
        const field = document.querySelector<HTMLInputElement>("#display_name");
        const submit = document.querySelector<HTMLButtonElement>('form[action="/workspace/profile/save"] button');
        const heading = document.querySelector("main h1");
        if (!field || !submit || !heading) throw Error("Rendered brand test controls missing");
        return {
          ink: hex("--gh-ink"),
          red: hex("--gh-red"),
          ghost: hex("--gh-ghost"),
          bone: hex("--gh-bone"),
          fieldHeight: field.getBoundingClientRect().height,
          buttonHeight: submit.getBoundingClientRect().height,
          fieldRadius: getComputedStyle(field).borderRadius,
          buttonRadius: getComputedStyle(submit).borderRadius,
          font: getComputedStyle(heading).fontFamily,
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      expect(styles).toMatchObject({
        ink: "#111111",
        red: "#c9282d",
        ghost: "#f7f4ef",
        bone: "#e6dfd5",
        fieldRadius: "6px",
        buttonRadius: "6px",
        overflow: false,
      });
      expect(styles.fieldHeight).toBeGreaterThanOrEqual(44);
      expect(styles.buttonHeight).toBeGreaterThanOrEqual(44);
      expect(styles.font.toLowerCase()).toContain("montserrat");
      await page.screenshot({ path: info.outputPath(`brand-${width}-${theme}.png`), fullPage: true });
      await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
      const violations = await page.evaluate(async () => {
        const axe = (window as unknown as { axe: { run(): Promise<{ violations: { id: string }[] }> } }).axe;
        return (await axe.run()).violations.map((v) => v.id);
      });
      expect(violations).toEqual([]);
      // Existing shadcn variant and native primary action share the same surface.
      await page.goto("/workspace/crm/create");
      const primary = page.getByRole("button", { name: "Luo yritys", exact: true });
      await expect(primary).toHaveCSS("background-color", "rgb(201, 40, 45)");
      await expect(primary).toHaveCSS("color", "rgb(247, 244, 239)");
    }
  }
});
