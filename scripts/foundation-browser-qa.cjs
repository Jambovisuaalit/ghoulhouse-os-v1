const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE);

(async () => {
  const browser = await chromium.launch();
  try {
    for (const [width, height] of [
      [1920, 1080],
      [768, 1024],
      [390, 844],
    ]) {
      const page = await browser.newPage({ viewport: { width, height } });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      const response = await page.goto("http://127.0.0.1:3000/foundation");
      assert.equal(response.status(), 200);
      await page.getByRole("heading", { name: "Työpöytä", level: 1 }).waitFor();
      if (width < 1024) await page.getByRole("button", { name: "Valikko" }).click();
      const links = page.getByRole("navigation").getByRole("link");
      assert.equal(await links.count(), 13);
      for (let i = 0; i < 13; i++) {
        if (width < 1024 && i > 0) await page.getByRole("button", { name: "Valikko" }).click();
        await links.nth(i).click();
        await page.waitForURL(`**/foundation#module-${i}`, { timeout: 10000 });
        assert.equal(new URL(page.url()).hash, `#module-${i}`);
        assert.equal(await page.locator(`#module-${i}`).count(), 1);
        assert.equal(await page.locator(".gh-navigation a").nth(i).getAttribute("aria-current"), "location");
        await page.waitForFunction((id) => document.activeElement?.id === id, `module-${i}`);
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      const theme = page.getByRole("button", { name: "Tumma tila" });
      await theme.click();
      await page.waitForFunction(() => document.documentElement.dataset.ghTheme === "dark");
      assert.equal(await theme.getAttribute("aria-pressed"), "true");
      await page.reload();
      await page.waitForFunction(() => document.documentElement.dataset.ghTheme === "dark");
      await theme.click();
      await page.waitForFunction(() => document.documentElement.dataset.ghTheme === "light");
      if (width >= 1024) {
        const sidebar = page.getByRole("button", { name: "Sivupalkki" });
        await sidebar.click();
        assert.equal(await sidebar.getAttribute("aria-expanded"), "false");
        await sidebar.click();
      }
      await page.getByRole("searchbox", { name: "Haku (esikatselu)" }).fill("testi");
      assert.equal(await page.getByRole("table").count(), 1);
      assert.deepEqual(errors, []);
      console.log(`PASS viewport ${width}x${height}`);
      await page.close();
    }
    const page = await browser.newPage();
    for (const route of ["/", "/dashboard/crm", "/auth/v1/login", "/chat", "/mail"]) {
      const response = await page.goto(`http://127.0.0.1:3000${route}`);
      assert.equal(response.status(), 200);
      assert.equal(new URL(page.url()).pathname, "/foundation");
      assert.equal(await page.locator('input[type="password"]').count(), 0);
      console.log(`PASS redirect ${route}`);
    }
    const missing = await page.goto("http://127.0.0.1:3000/nonexistent-gh-test");
    assert.equal(missing.status(), 404);
    console.log("PASS unknown route");
    // Run the targeted regression in the same CI smoke-test step.
    const { execFileSync } = require("node:child_process");
    const { join } = require("node:path");
    execFileSync(process.execPath, [join(__dirname, "mobile-navigation-theme-qa.cjs")], {
      stdio: "inherit",
      env: process.env,
    });
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
