import { expect, test } from "@playwright/test";

import { join } from "node:path";

const fixtureURL = process.env.GH_TEST_AUTH_URL;
if (!fixtureURL || new URL(fixtureURL).hostname !== "127.0.0.1") throw Error("Loopback fixture required");
test("persistent company, evidence, checks, approval, opportunity and task workflow", async ({ page }, info) => {
  const account = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(account.email);
  await page.getByLabel("Salasana", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio" }).click();
  await page.goto("/workspace/crm/companies");
  const registry = page.getByRole("table", { name: "Yritysrekisterin taulukko" });
  const existing = registry.getByRole("row").filter({ hasText: "Tutkimusyritys" });
  await expect(existing).toContainText("Fixture seller");
  await expect(existing.getByRole("cell").last().locator("time")).toHaveAttribute("datetime", /.+/);
  await expect(page.getByRole("navigation", { name: "Yritysrekisterin sivutus" })).toContainText("Sivu 1 / 1");
  await expect(page.getByText("1 hakutulosta", { exact: false })).toBeVisible();
  await expect(page.locator(".ghds-page-header h1")).toHaveText("Yritysrekisteri");
  const stateSelect = page.getByRole("combobox", { name: "Kontaktointitila", exact: true });
  await expect(stateSelect.locator("option")).toHaveText([
    "Kaikki",
    "Tarkistettava",
    "Tarkistettu",
    "Seurannassa",
    "Kontaktointi estetty",
  ]);
  expect(
    await stateSelect
      .locator("option")
      .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value)),
  ).toEqual(["", "EPÄSELVÄ", "OK", "HOLD", "ESTO"]);
  await expect(existing).toContainText("Tarkistettu");
  for (const width of [1280, 320])
    for (const theme of ["light", "dark"]) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate((value) => {
        localStorage.setItem("gh-os-theme", value);
        document.documentElement.dataset.ghTheme = value;
        document.documentElement.classList.toggle("dark", value === "dark");
      }, theme);
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-gh-theme", theme);
      await expect(stateSelect).toBeVisible();
      if (width < 768) {
        const cards = page.getByRole("list", { name: "Yritysrekisterin yrityskortit" });
        await expect(cards).toBeVisible();
        await expect(cards.getByRole("link", { name: "Tutkimusyritys" })).toBeVisible();
        await expect(cards).toContainText("Fixture seller");
        await expect(cards).toContainText("Tarkistettu");
      } else {
        await expect(registry).toBeVisible();
      }
      const controls = await page.evaluate(() => {
        const root = getComputedStyle(document.documentElement);
        const hex = (value: string) => value.trim().replace(/^#([a-f0-9])([a-f0-9])([a-f0-9])$/i, "#$1$1$2$2$3$3");
        const input = document.querySelector('#workspace-content input[name="q"]');
        const select = document.querySelector('#workspace-content select[name="state"]');
        const button = document.querySelector('#workspace-content form[method="get"] button[type="submit"]');
        return {
          red: hex(root.getPropertyValue("--gh-red")),
          ink: hex(root.getPropertyValue("--gh-ink")),
          ghost: hex(root.getPropertyValue("--gh-ghost")),
          bone: hex(root.getPropertyValue("--gh-bone")),
          sizes: [input, select, button].map((element) => {
            if (!element) throw Error("Missing real UI control");
            const s = getComputedStyle(element);
            return { height: element.getBoundingClientRect().height, radius: s.borderRadius };
          }),
        };
      });
      expect(controls.red).toBe("#c9282d");
      expect(controls.ink).toBe("#111111");
      expect(controls.ghost).toBe("#f7f4ef");
      expect(controls.bone).toBe("#e6dfd5");
      for (const control of controls.sizes) {
        expect(control.height).toBeGreaterThanOrEqual(44);
        expect(control.radius).toBe("6px");
      }
      await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
      const issues = await page.evaluate(
        async () =>
          (await (window as unknown as { axe: { run: () => Promise<{ violations: unknown[] }> } }).axe.run())
            .violations,
      );
      expect(issues).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(`unified-registry-${width}-${theme}.png`), fullPage: true });
    }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => {
    localStorage.setItem("gh-os-theme", "light");
    document.documentElement.dataset.ghTheme = "light";
    document.documentElement.classList.remove("dark");
  });
  await page.screenshot({ path: info.outputPath("company-registry-desktop.png"), fullPage: true });
  await page.goto("/workspace/crm/create");
  await page.getByLabel("Virallinen nimi").fill("Uusi pysyvä yritys");
  await page.getByLabel("Y-tunnus").fill("2345678-0");
  await page.getByLabel("Kunta", { exact: true }).fill("Espoo");
  await page.getByRole("button", { name: "Luo yritys" }).click();
  await expect(page).toHaveURL(/\/workspace\/crm\/company\?.*id=/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Uusi pysyvä yritys" })).toBeVisible();
  // A contact listing must work with both direct and junction-table company
  // relationships. Exercise the empty state and canonical parent lookup.
  const companyCardUrl = page.url();
  await page.goto("/workspace/crm/contacts");
  await expect(page.getByText("Ei yhteyshenkilöitä.", { exact: true })).toBeVisible();
  await page.goto(companyCardUrl);
  const contactForm = page.locator('form[action="/workspace/crm/save"]').filter({
    has: page.getByRole("button", { name: "Lisää yhteyshenkilö", exact: true }),
  });
  await contactForm.getByLabel("Nimi", { exact: true }).fill("Synteettinen yhteyshenkilö");
  await contactForm.getByRole("button", { name: "Lisää yhteyshenkilö", exact: true }).click();
  await page.goto("/workspace/crm/contacts");
  await expect(
    page.getByRole("link", { name: "Synteettinen yhteyshenkilö · Uusi pysyvä yritys", exact: true }),
  ).toBeVisible();
  await page.goto(`/workspace/crm/companies?q=23456780&state=${encodeURIComponent("EPÄSELVÄ")}`);
  await expect(page.getByRole("link", { name: "Uusi pysyvä yritys", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Tutkimusyritys", exact: true })).toHaveCount(0);
  await page.goto("/workspace/crm/revenue");
  const prospectForm = page.getByRole("form", { name: "Uusi prospekti", exact: true });
  await expect(prospectForm).toHaveCount(1, { timeout: 5000 });
  const companySelect = prospectForm.locator('select[name="company_id"]');
  await expect(companySelect).toHaveCount(1, { timeout: 5000 });
  const target = await companySelect
    .locator("option")
    .evaluateAll((options) =>
      options.map((option) => ({ text: option.textContent, value: (option as HTMLOptionElement).value })),
    );
  const targetId = target.find((option) => option.text?.trim() === "Tutkimusyritys")?.value;
  expect(targetId).toBeTruthy();
  const search = page.getByRole("form", { name: "Hae prospektin yritys", exact: true });
  await search.getByLabel("Hae yrityksen nimellä").fill("Tutkimusyritys");
  await search.getByRole("button", { name: "Hae", exact: true }).click();
  await expect(companySelect.locator("option")).toHaveCount(2);
  await companySelect.selectOption(targetId ?? "", { timeout: 5000 });
  await prospectForm.getByRole("button", { name: "Tallenna", exact: true }).click();
  const selected = new URL(page.url()).searchParams.get("id");
  expect(selected).toBeTruthy();
  const repeated = await page.request.post("/workspace/crm/revenue/save", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: { action: "prospect", company_id: targetId ?? "", next_action: "Must not overwrite existing prospect" },
    maxRedirects: 0,
  });
  expect(repeated.status()).toBeGreaterThanOrEqual(300);
  expect(repeated.status()).toBeLessThan(400);
  const repeatedLocation = new URL(repeated.headers().location ?? "", page.url());
  expect(repeatedLocation.searchParams.get("id")).toBe(selected);
  await search.getByLabel("Hae yrityksen nimellä").fill("Tutkimusyritys");
  await search.getByRole("button", { name: "Hae", exact: true }).click();
  await expect(page.getByRole("link", { name: "Avaa olemassa oleva prospekti: Tutkimusyritys" })).toHaveAttribute(
    "href",
    `/workspace/crm/revenue?id=${selected}`,
  );
  await expect(companySelect).toHaveCount(0);
  await expect(page.getByText("Must not overwrite existing prospect")).toHaveCount(0);
  await page.getByRole("link", { name: "Avaa olemassa oleva prospekti: Tutkimusyritys" }).click();
  const formNames: Record<string, string> = {
    research: "Tutkimuslähde",
    verification: "Kriteerin varmennus",
    review: "Johdon päätös",
    opportunity: "Uusi myyntimahdollisuus",
    checks: "Kelpoisuustarkistukset",
    task: "Uusi tehtävä",
    "task-update": "Tehtävän päivitys",
  };
  const form = (action: string) => page.getByRole("form", { name: formNames[action], exact: true });
  await form("research").getByLabel("Lähdeosoite").fill("https://example.invalid/research");
  await form("research").getByLabel("Havainto").fill("Synteettinen lähdevarmennus");
  await form("research").getByRole("button").click();
  for (const criterion of ["industry", "region", "employee_count", "project_value", "decision_maker"]) {
    await form("verification").getByLabel("Kriteeri").selectOption(criterion);
    await form("verification").getByLabel("Tulos").selectOption("confirmed");
    await form("verification").getByLabel("Perustelu").fill("Synteettinen todennettu kriteeri");
    await form("verification").getByRole("button").click();
  }
  await expect(form("opportunity")).toHaveCount(0);
  for (const label of ["Asiakkuushistoria", "Kontaktointihistoria", "Markkinointikiellot"])
    await form("checks").getByRole("combobox", { name: label, exact: true }).selectOption("clear", { timeout: 5000 });
  await form("checks").getByRole("button").click();
  await form("review").getByLabel("Päätös").selectOption("OK");
  await form("review").getByLabel("Perustelu").fill("Valtuutettu testihyväksyntä");
  await form("review").getByRole("button").click();
  await form("opportunity").getByLabel("Nimi", { exact: true }).fill("Testimahdollisuus");
  await form("opportunity").getByLabel("Arvioitu kuukausiarvo sentteinä (ALV 0 %)").fill("75000");
  await form("opportunity").getByLabel("Seuraava toimenpide").fill("Varmista sovittu yhteydenotto");
  await form("opportunity").getByRole("button").click();
  await expect(page.getByRole("heading", { name: "Testimahdollisuus" })).toBeVisible();
  await form("task").getByLabel("Tehtävä", { exact: true }).fill("Testitehtävä");
  await form("task").getByRole("button").click();
  await page.reload();
  await expect(page.locator("#workspace-content").getByText(/Testitehtävä/)).toBeVisible();
  await form("task-update").getByLabel("Tehtävän tila").selectOption("done");
  await form("task-update").getByRole("button").click();
  await expect(page.getByText(/Testitehtävä · Valmis/)).toBeVisible();
  await page.goto("/workspace/tasks?state=done");
  await expect(
    page.locator("#workspace-content").getByRole("link", { name: "Testitehtävä", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Avaa uudelleen", exact: true }).click();
  await page.goto("/workspace/tasks");
  await expect(
    page.locator("#workspace-content").getByRole("link", { name: "Testitehtävä", exact: true }),
  ).toBeVisible();
  await page.goto("/workspace/search?q=Tutkimus");
  await expect(page.getByRole("link", { name: "Tutkimusyritys", exact: true })).toBeVisible();
  await page.goto("/workspace/sales/kanban");
  await expect(page.getByRole("link", { name: "Testimahdollisuus", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Testivaihe/ })).toBeVisible();
  const shift = page
    .locator('form[action="/workspace/crm/revenue/save"]')
    .filter({ has: page.getByRole("button", { name: "Tallenna vaihesiirto", exact: true }) });
  const card = page.getByRole("article", { name: "Testimahdollisuus", exact: true });
  await expect(card).toContainText("Tutkimusyritys");
  await expect(card).toContainText("Fixture seller");
  await expect(card).toContainText(/750.*€.*kk/);
  await expect(shift.getByLabel("Seuraava vaihe").locator("option")).toHaveCount(2);
  const stale = await shift
    .locator("input[type=hidden]")
    .evaluateAll((inputs) =>
      Object.fromEntries(inputs.map((node) => [(node as HTMLInputElement).name, (node as HTMLInputElement).value])),
    );
  await shift.getByLabel("Seuraava vaihe").selectOption({ label: "Testineuvottelu" });
  await shift.getByLabel("Seuraava toimenpide", { exact: true }).fill("Valmistele neuvottelu");
  await shift.getByRole("button", { name: "Tallenna vaihesiirto", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace\/sales\/kanban\?saved=true&moved=.+#opportunity-/);
  await expect(
    page.getByRole("status").filter({ hasText: "Vaihesiirto ja seuraava toimenpide tallennettu" }),
  ).toBeVisible();
  await page.reload();
  const column = page
    .getByRole("heading", { name: /Testineuvottelu/ })
    .locator("..")
    .locator("..");
  await expect(column.getByRole("link", { name: "Testimahdollisuus", exact: true })).toBeVisible();
  await expect(column.getByText("Seuraavaksi: Valmistele neuvottelu", { exact: true })).toBeVisible();

  const movedCard = column.getByRole("article", { name: "Testimahdollisuus", exact: true });
  await movedCard.getByText("Vaihehistoria kortilla", { exact: true }).click();
  const historyEntry = movedCard.getByRole("listitem").filter({ hasText: "Testivaihe → Testineuvottelu" });
  await expect(historyEntry).toHaveCount(1);
  await expect(historyEntry.locator("time")).toHaveAttribute("datetime", /.+/);
  const retry = await page.request.post("/workspace/crm/revenue/save", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: { ...stale, stage_id: stale.expected_stage_id, next_action: "Stale overwrite" },
    maxRedirects: 0,
  });
  expect(retry.status()).toBe(409);
  expect(await retry.text()).toContain("Muutostasi ei tallennettu");
  const forgedMove = await page.request.post("/workspace/crm/revenue/save", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: {
      action: "opportunity-update",
      prospect_id: selected ?? "",
      opportunity_id: stale.opportunity_id,
      stage_id: account.orgB,
      title: "Testimahdollisuus",
      next_action: "Forged stage",
    },
    maxRedirects: 0,
  });
  expect(forgedMove.status()).toBe(400);
  await page.reload();
  await expect(page.getByRole("article", { name: "Testimahdollisuus", exact: true })).toContainText(
    "Seuraavaksi: Valmistele neuvottelu",
  );
  for (const width of [1280, 320])
    for (const theme of ["light", "dark"]) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
        document.documentElement.classList.toggle("dark", value === "dark");
      }, theme);
      await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
      const violations = await page.evaluate(
        async () =>
          (await (window as unknown as { axe: { run: () => Promise<{ violations: unknown[] }> } }).axe.run())
            .violations,
      );
      expect(violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(`kanban-${width}-${theme}.png`), fullPage: true });
    }
  await page.screenshot({ path: info.outputPath("sales-kanban-desktop.png"), fullPage: true });
  await page.goto(`/workspace/crm/company?id=${targetId}`);
  await expect(page.getByRole("heading", { name: "Tutkimusyritys", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Myyntimahdollisuudet/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Testimahdollisuus", exact: true })).toBeVisible();
  await expect(page.getByText("CRM-vaihe: Testineuvottelu", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Testitehtävä", exact: true })).toBeVisible();
  await expect(page.getByText("CRM-vaihe: Testivaihe → Testineuvottelu", { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("company-card-desktop.png"), fullPage: true });

  await page.goto(`/workspace/crm/revenue?id=${selected}`);

  // Tampering with the immutable company/tenant through a form never becomes approval.
  const forged = await page.request.post("/workspace/crm/revenue/save", {
    headers: { Origin: "https://foreign.invalid" },
    form: { action: "review", prospect_id: selected ?? "", decision: "OK", reason: "Forged" },
    maxRedirects: 0,
  });
  expect(forged.status()).toBe(403);
  for (const [width, height] of [
    [1280, 800],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await page.reload();
    await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
    const issues = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run(opts: unknown): Promise<{ violations: { id: string }[] }> } }).axe;
      return (
        await axe.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })
      ).violations.map((v) => v.id);
    });
    expect(issues).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`${width}-workflow.png`), fullPage: true });
  }
  await page.goto("/workspace/crm/queue");
  await expect(page.locator("table").first().getByRole("link", { name: "Tutkimusyritys", exact: true })).toBeVisible();
  await expect(
    page.getByRole("table", { name: "Oma myyntijono" }).getByRole("link", { name: "Tutkimusyritys", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Testikäyttäjä – oma myyntijono", exact: true })).toBeVisible();
  await expect(page.locator('[data-metric="queue-target"] dd').first()).toHaveText("1 / 100");
  await expect(page.locator('[data-metric="daily-target"] dd').first()).toHaveText("0 / 20");
  await expect(page.locator('[data-metric="daily-target"]')).toContainText("Päivätavoitteesta jäljellä 20");
  await expect(page.getByRole("region", { name: "Henkilökohtainen myyntityö" })).toContainText(
    "crm_personal_sales_queue",
  );
  await expect(page.getByRole("region", { name: "Henkilökohtainen myyntityö" }).locator("time")).toHaveCount(1);
  // No request parameter may select a different seller's queue.
  await page.goto(`/workspace/crm/queue?userId=${account.orgB}&assigned_to=${account.orgB}`);
  await expect(page.getByRole("table", { name: "Oma myyntijono" })).toContainText("Tutkimusyritys");
  for (const width of [1280, 320])
    for (const theme of ["light", "dark"]) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
        document.documentElement.classList.toggle("dark", value === "dark");
      }, theme);
      await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
      const violations = await page.evaluate(
        async () =>
          (await (window as unknown as { axe: { run: () => Promise<{ violations: unknown[] }> } }).axe.run())
            .violations,
      );
      expect(violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(`personal-queue-${width}-${theme}.png`), fullPage: true });
    }
  const companyHref = await page
    .locator("table")
    .first()
    .getByRole("link", { name: "Tutkimusyritys", exact: true })
    .getAttribute("href");
  const companyId = new URL(companyHref ?? "/", "http://127.0.0.1:3100").searchParams.get("id");
  expect(companyId).toBeTruthy();
  const suppressed = await page.request.post("/workspace/crm/save", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: {
      action: "history",
      company_id: companyId ?? "",
      kind: "opt_out",
      channel: "email",
      note: "Synteettinen markkinointikielto",
    },
    maxRedirects: 0,
  });
  expect(suppressed.status()).toBe(303);
  await page.reload();
  await expect(page.getByRole("link", { name: "Tutkimusyritys", exact: true })).toHaveCount(0);
  const bypass = await page.request.post("/workspace/crm/revenue/save", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: { action: "review", prospect_id: selected ?? "", decision: "OK", reason: "Kieltoa ei saa ohittaa" },
    maxRedirects: 0,
  });
  expect(bypass.status()).toBe(400);
  await page.goto("/workspace/sales/kanban");
  await expect(page.getByRole("link", { name: "Testimahdollisuus", exact: true })).toHaveCount(0);
  // The commercial UI is discoverable, but may not create real offers until its
  // persistent, versioned and authorized backend has been approved.
  await page.goto("/workspace/commercial/generator");
  await expect(page.getByRole("heading", { name: "Tarjousgeneraattori" })).toBeVisible();
  await expect(page.getByText("Pysyvä kaupallinen työtila.", { exact: false })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "Tarjouksen lähtötiedot puuttuvat" })).toBeVisible();
  await expect(page.getByRole("form", { name: "Tallenna tarjousversio" })).toHaveCount(0);
});
