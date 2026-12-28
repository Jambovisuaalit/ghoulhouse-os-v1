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
      if (width < 768) await page.getByRole("button", { name: "Valikko", exact: true }).click();
      const links = page.getByRole("navigation").getByRole("link");
      assert.equal(await links.count(), 13);
      for (let i = 0; i < 13; i++) {
        if (width < 768 && i > 0) await page.getByRole("button", { name: "Valikko", exact: true }).click();
        await page.locator(`.gh-navigation a[href="/foundation#module-${i}"]`).click();
        await page.waitForURL(`**/foundation#module-${i}`, { timeout: 10000 });
        assert.equal(new URL(page.url()).hash, `#module-${i}`);
        assert.equal(await page.locator(`#module-${i}`).count(), 1);
        assert.equal(
          await page.locator(`.gh-navigation a[href="/foundation#module-${i}"]`).getAttribute("aria-current"),
          "location",
        );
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
      await page.getByRole("searchbox", { name: "Hae moduulia" }).fill("testi");
      assert.equal(await page.getByRole("status").filter({ hasText: "0 hakutulosta" }).count(), 1);
      await page.getByRole("button", { name: "Tyhjennä haku" }).click();
      assert.deepEqual(errors, []);
      console.log(`PASS viewport ${width}x${height}`);
      await page.close();
    }
    const page = await browser.newPage();
    for (const route of ["/", "/dashboard/crm", "/chat", "/mail"]) {
      const response = await page.goto(`http://127.0.0.1:3000${route}`);
      assert.equal(response.status(), 200);
      assert.equal(new URL(page.url()).pathname, "/foundation");
      assert.equal(await page.locator('input[type="password"]').count(), 0);
      console.log(`PASS redirect ${route}`);
    }
    const missing = await page.goto("http://127.0.0.1:3000/nonexistent-gh-test");
    assert.equal(missing.status(), 404);
    console.log("PASS unknown route");
    const auth = await page.goto("http://127.0.0.1:3000/login");
    assert.equal(auth.status(), 200);
    await page.getByRole("heading", { name: "Kirjaudu sisään", level: 1 }).waitFor();
    assert.equal(await page.getByLabel("Sähköposti", { exact: true }).count(), 1);
    assert.equal(await page.locator('input[type="password"]').count(), 1);
    console.log("PASS actual login route replaces obsolete auth prototype redirect");
    const searchPage = await browser.newPage();
    await searchPage.goto("http://127.0.0.1:3000/foundation");
    const search = searchPage.getByRole("searchbox", { name: "Hae moduulia" });
    await search.fill("  TUOTANTO  ");
    await searchPage.getByRole("list", { name: "Moduulihaun tulokset" }).waitFor();
    assert.equal(await searchPage.getByRole("list", { name: "Moduulihaun tulokset" }).getByRole("link").count(), 1);
    await searchPage.getByRole("list", { name: "Moduulihaun tulokset" }).getByRole("link").click();
    await searchPage.waitForFunction(() => document.activeElement?.id === "module-4");
    assert.equal(
      await searchPage.locator('.gh-navigation [aria-current="location"]').getAttribute("aria-label"),
      "Tuotanto",
    );
    await search.fill("henkilosto");
    assert.equal(await searchPage.getByRole("list", { name: "Moduulihaun tulokset" }).getByRole("link").count(), 1);
    await search.fill("<script>");
    assert.equal(await searchPage.getByRole("status").filter({ hasText: "0 hakutulosta" }).count(), 1);
    await searchPage.getByRole("button", { name: "Tyhjennä haku" }).click();
    assert.equal(await search.evaluate((element) => element === document.activeElement), true);
    assert.equal(await searchPage.locator(".gh-navigation a svg").count(), 13);
    await searchPage.getByRole("button", { name: "Sivupalkki" }).click();
    const link = searchPage.getByRole("link", { name: "Juridiikka ja vaatimustenmukaisuus", exact: true });
    await searchPage.waitForFunction(() => document.querySelector(".gh-shell")?.dataset.collapsed === "true");
    await searchPage.keyboard.press("Tab");
    await link.focus();
    assert.equal(await link.evaluate((element) => getComputedStyle(element, "::after").display), "block");
    await searchPage.keyboard.press("Escape");
    await searchPage.waitForFunction(() => document.querySelector(".gh-shell")?.dataset.hintDismissed === "true");
    assert.equal(await link.evaluate((element) => getComputedStyle(element, "::after").display), "none");
    await searchPage.getByRole("button", { name: "Tumma tila" }).click();
    await searchPage.waitForFunction(() => document.documentElement.classList.contains("dark"));
    assert.equal(await searchPage.evaluate(() => document.documentElement.style.colorScheme), "dark");
    await searchPage.close();
    console.log("PASS module search, empty/reset, Finnish labels, icon labels and shared theme");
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
