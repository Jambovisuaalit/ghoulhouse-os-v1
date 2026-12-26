const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE);

const origin = "http://127.0.0.1:3000";
(async () => {
  const browser = await chromium.launch();
  try {
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [768, 1024],
    ]) {
      const page = await browser.newPage({ viewport: { width, height } });
      await page.goto(`${origin}/foundation`);
      if (width >= 768) {
        assert.equal(await page.locator(".gh-sidebar").isVisible(), true);
        assert.equal(await page.getByRole("button", { name: "Valikko", exact: true }).isVisible(), false);
        const production = page.getByRole("link", { name: "Tuotanto", exact: true });
        await production.click();
        await page.waitForURL("**#module-4");
        await page.waitForFunction(() => document.activeElement?.id === "module-4");
        assert.equal(await production.getAttribute("aria-current"), "location");
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.getByRole("button", { name: "Sivupalkki", exact: true }).focus();
        await page.setViewportSize({ width, height });
        await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "GhoulHouse OS");
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        console.log(`PASS tablet rail, focus, current target and resize ${width}x${height}`);
        await page.close();
        continue;
      }
      const toggle = page.getByRole("button", { name: /^(Valikko|Sulje valikko)$/ });
      const current = page.locator('.gh-navigation [aria-current="location"]');
      await toggle.click();
      assert.equal(await toggle.textContent(), "Sulje valikko");
      await current.waitFor();
      assert.equal(await current.evaluate((element) => element === document.activeElement), true);
      const position = await toggle.boundingBox();
      assert.equal(position.y >= 0 && position.y + position.height <= height, true);
      // Even the last link must be keyboard reachable without losing the close control.
      await page.getByRole("link", { name: "Järjestelmänhallinta", exact: true }).focus();
      const last = await toggle.boundingBox();
      assert.equal(last.y >= 0 && last.y + last.height <= height, true);
      await page.keyboard.press("Escape");
      assert.equal(await toggle.getAttribute("aria-expanded"), "false");
      assert.equal(await toggle.evaluate((element) => element === document.activeElement), true);
      await toggle.click();
      const production = page.getByRole("link", { name: "Tuotanto", exact: true });
      await production.click();
      await page.waitForURL("**#module-4");
      await page.waitForFunction(() => document.activeElement?.id === "module-4");
      assert.equal(await toggle.getAttribute("aria-expanded"), "false");
      assert.equal(await page.locator('.gh-navigation [aria-current="location"]').count(), 1);
      const top = await page.locator("#module-4").boundingBox();
      assert.equal(top.y >= 64, true, "focused target must not be hidden behind sticky header");
      await toggle.click();
      assert.equal(await production.getAttribute("aria-current"), "location");
      assert.equal(await production.evaluate((element) => element === document.activeElement), true);
      await page.getByRole("button", { name: "Sulje valikko" }).click();
      assert.equal(await toggle.evaluate((element) => element === document.activeElement), true);
      await page.goto(`${origin}/foundation#module-8`);
      await toggle.click();
      assert.equal(await current.getAttribute("aria-label"), "Raportointi");
      await page.getByRole("link", { name: "Talous", exact: true }).click();
      await page.waitForURL("**#module-5");
      await page.goBack();
      await toggle.click();
      assert.equal(await current.getAttribute("aria-label"), "Raportointi");
      // Resize an open mobile menu, then return to mobile: no hidden stale open state/focus.
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.getByRole("button", { name: "Sivupalkki" }).focus();
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => document.activeElement?.classList.contains("gh-mobile-toggle"));
      assert.equal(await toggle.getAttribute("aria-expanded"), "false");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      console.log(`PASS navigation focus, close, current target, history and resize ${width}x${height}`);
      await page.close();
    }

    const context = await browser.newContext();
    const first = await context.newPage();
    const second = await context.newPage();
    await first.goto(`${origin}/foundation`);
    await second.goto(`${origin}/foundation`);
    for (const dark of [true, false, true]) {
      await first.getByRole("button", { name: "Tumma tila" }).click();
      await second.waitForFunction(
        (expected) => document.documentElement.dataset.ghTheme === expected,
        dark ? "dark" : "light",
      );
      assert.equal(await second.getByRole("button", { name: "Tumma tila" }).getAttribute("aria-pressed"), String(dark));
      assert.equal(await second.evaluate(() => document.documentElement.classList.contains("dark")), dark);
    }
    await first.evaluate(() => localStorage.removeItem("gh-os-theme"));
    await second.waitForFunction(() => document.documentElement.dataset.ghTheme === "light");
    assert.equal(await second.getByRole("button", { name: "Tumma tila" }).getAttribute("aria-pressed"), "false");
    await first.evaluate(() => {
      localStorage.setItem("gh-os-theme", "dark");
    });
    await second.waitForFunction(() => document.documentElement.dataset.ghTheme === "dark");
    await first.evaluate(() => localStorage.clear());
    await second.waitForFunction(() => document.documentElement.dataset.ghTheme === "light");
    await second.reload();
    assert.equal(await second.getByRole("button", { name: "Tumma tila" }).getAttribute("aria-pressed"), "false");
    console.log("PASS cross-tab theme toggle, remove, clear and reload");
    await context.close();

    for (const failure of ["read-and-write", "write-only"]) {
      const isolated = await browser.newContext();
      await isolated.addInitScript((mode) => {
        if (mode === "read-and-write")
          Object.defineProperty(window, "localStorage", {
            get() {
              throw new DOMException("Unavailable", "SecurityError");
            },
          });
        else
          Storage.prototype.setItem = () => {
            throw new DOMException("Full", "QuotaExceededError");
          };
      }, failure);
      const page = await isolated.newPage();
      await page.goto(`${origin}/foundation`);
      const toggle = page.getByRole("button", { name: "Tumma tila" });
      for (const theme of ["dark", "light", "dark"]) {
        await toggle.click();
        await page.waitForFunction((value) => document.documentElement.dataset.ghTheme === value, theme);
        assert.equal(await toggle.getAttribute("aria-pressed"), String(theme === "dark"));
      }
      console.log(`PASS theme without persistent storage: ${failure}`);
      await isolated.close();
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
