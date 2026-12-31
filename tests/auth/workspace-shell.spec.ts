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
  await page.getByRole("button", { name: /Siirry näkymään Ctrl/ }).click();
  const command = page.getByRole("dialog", { name: "Siirry näkymään" });
  await expect(command).toBeVisible();
  await command.getByLabel("Hae näkymää").fill("sopim");
  await expect(command.getByRole("link", { name: "Sopimusluonnokset", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(command).not.toBeVisible();
  await expect(page.getByRole("button", { name: /Siirry näkymään Ctrl/ })).toBeFocused();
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

test("mobile drawer, compact toolbar and four primary destinations keep tasks visible at narrow widths", async ({
  page,
}, info) => {
  await fetch(`${url}/_control`, {
    method: "POST",
    body: JSON.stringify({ roleHomeData: true, permissions: ["sales.read", "sales.create", "sales.update"] }),
  });
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    for (const theme of ["light", "dark"]) {
      await page.evaluate((value) => localStorage.setItem("gh-os-theme", value), theme);
      await page.goto("/workspace/tasks");
      await expect(page.getByRole("heading", { name: "Omat tehtävät", exact: true })).toBeVisible();
      await expect(
        page.locator(".gh-task-list").getByText("Fixture: oma myyntitehtävä", { exact: true }),
      ).toBeVisible();
      await expect(page.getByText("Tehtäviä ei voitu ladata", { exact: true })).toHaveCount(0);
      await expect(page.locator("html")).toHaveAttribute("data-gh-theme", theme);
      const geometry = await page.evaluate(() => {
        const toolbar = document.querySelector(".gh-workspace-toolbar")!;
        const r = toolbar.getBoundingClientRect();
        const elements = [...toolbar.querySelectorAll("button, summary, a")].filter((e) => {
          const s = getComputedStyle(e);
          const box = e.getBoundingClientRect();
          return (
            s.visibility !== "hidden" && box.width > 0 && box.height > 0 && box.top >= r.top && box.bottom <= r.bottom
          );
        });
        return {
          width: document.documentElement.scrollWidth,
          viewport: innerWidth,
          height: r.height,
          overlap: elements.some((a, i) =>
            elements.slice(i + 1).some((b) => {
              if (a.contains(b) || b.contains(a)) return false;
              const x = a.getBoundingClientRect(),
                y = b.getBoundingClientRect();
              return (
                Math.min(x.right, y.right) - Math.max(x.left, y.left) > 2 &&
                Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 2
              );
            }),
          ),
        };
      });
      expect(geometry.width).toBeLessThanOrEqual(geometry.viewport);
      expect(geometry.overlap).toBe(false);
      if (width < 1024) {
        expect(geometry.height).toBeLessThanOrEqual(64);
        const bar = page.getByRole("navigation", { name: "Pikavalinnat" });
        await expect(bar).toBeVisible();
        await expect(bar.getByRole("link", { name: "Tehtävät" })).toHaveAttribute("aria-current", "page");
        await expect(bar.getByRole("link")).toHaveCount(4);
        await page.getByRole("button", { name: "Avaa navigaatio" }).click();
        const dialog = page.getByRole("dialog", { name: "Navigaatio" });
        await expect(dialog.getByRole("button", { name: "Sulje navigaatio" })).toBeInViewport();
        await dialog.getByRole("button", { name: "Sulje navigaatio" }).click();
        await expect(dialog).not.toBeVisible();
      }
      await page.screenshot({ path: info.outputPath(`tasks-${width}-${theme}.png`) });
      await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
      const issues = await page.evaluate(async () =>
        (
          await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run()
        ).violations.map((v) => v.id),
      );
      expect(issues).toEqual([]);
    }
  }
});
