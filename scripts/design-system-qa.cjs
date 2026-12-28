const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE);

(async () => {
  const browser = await chromium.launch();
  const output = "/tmp/gh-design-qa";
  fs.mkdirSync(output, { recursive: true });
  const results = [];
  try {
    for (const [width, height] of [
      [1920, 1080],
      [768, 1024],
      [390, 844],
      [320, 800],
    ]) {
      const page = await browser.newPage({ viewport: { width, height } });
      await page.goto("http://127.0.0.1:3000/foundation");
      await page.evaluate(() => document.fonts.ready);
      await page.keyboard.press("Tab");
      assert.equal(await page.locator(":focus").textContent(), "Siirry sisältöön");
      await page.keyboard.press("Enter");
      assert.equal(await page.locator(":focus").getAttribute("id"), "gh-main");
      for (const theme of ["light", "dark"]) {
        if (theme === "dark") {
          await page.getByRole("button", { name: "Tumma tila" }).click();
          await page.waitForFunction(() => document.documentElement.dataset.ghTheme === "dark");
        }
        await page.addScriptTag({ path: process.env.AXE_SCRIPT });
        const audit = await page.evaluate(() =>
          window.axe.run({
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
          }),
        );
        results.push({ width, height, theme, violations: audit.violations });
        for (const query of ["tuotanto", "juridiikka", "ei-osumia-xyz"]) {
          await page.getByRole("searchbox", { name: "Hae moduulia" }).fill(query);
          const searchAudit = await page.evaluate(() =>
            window.axe.run({
              runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
            }),
          );
          results.push({ width, height, theme, query, violations: searchAudit.violations });
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
          console.log(`QA ${width}x${height} ${theme} search ${query}: ${searchAudit.violations.length} violations`);
        }
        await page.getByRole("button", { name: "Tyhjennä haku" }).click();
        await page.screenshot({ path: `${output}/${width}-${theme}.png`, fullPage: true, animations: "disabled" });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        console.log(`QA ${width}x${height} ${theme}: ${audit.violations.length} violations`);
      }
      await page.close();
    }
  } finally {
    fs.writeFileSync(`${output}/accessibility.json`, JSON.stringify(results, null, 2));
    await browser.close();
  }
  assert.equal(results.flatMap((result) => result.violations).length, 0);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
