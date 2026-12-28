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
  await page.goto("/workspace/crm/create");
  await page.getByLabel("Virallinen nimi").fill("Uusi pysyvä yritys");
  await page.getByLabel("Y-tunnus").fill("2345678-0");
  await page.getByLabel("Kunta", { exact: true }).fill("Espoo");
  await page.getByRole("button", { name: "Luo yritys" }).click();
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
  await page.getByLabel("Hae yhteyshenkilön nimellä").fill("Synteettinen");
  await page.getByRole("button", { name: "Hae kontaktit", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Synteettinen yhteyshenkilö · Uusi pysyvä yritys", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Hae yhteyshenkilön nimellä").fill("Ei löydy tästä rekisteristä");
  await page.getByRole("button", { name: "Hae kontaktit", exact: true }).click();
  await expect(page.getByText("0 yhteyshenkilöä", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Synteettinen yhteyshenkilö · Uusi pysyvä yritys", exact: true }),
  ).toHaveCount(0);
  await page.goto("/workspace/crm/contact-import");
  await page.getByLabel("Aineiston nimi", { exact: false }).fill("Synthetic contact import");
  await page
    .getByLabel("CSV-sisältö", { exact: true })
    .fill(
      "business_id;name;title;email;phone\n23456780;Tuotu synteettinen henkilö;Ostaja;contact@example.invalid;+35840123456",
    );
  await page.getByRole("button", { name: "Tee kuivaharjoittelu", exact: true }).click();
  await expect(page.getByText("Kuivaharjoittelu valmis — ei tuotu", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Vahvista kontaktituonti", exact: true }).click();
  await expect(page.getByText("Tuonti vahvistettu", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Vahvista kontaktituonti", exact: true })).toHaveCount(0);
  await page.goto("/workspace/crm/contacts");
  await expect(
    page.getByRole("link", { name: "Tuotu synteettinen henkilö · Uusi pysyvä yritys", exact: true }),
  ).toBeVisible();

  await page.goto("/workspace/crm/companies?q=23456780&state=" + encodeURIComponent("EPÄSELVÄ"));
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
  await companySelect.selectOption(targetId ?? "", { timeout: 5000 });
  await prospectForm.getByRole("button", { name: "Tallenna", exact: true }).click();
  const selected = new URL(page.url()).searchParams.get("id");
  expect(selected).toBeTruthy();
  await page.goto("/workspace/crm/operations");
  const stageForm = () => page.locator(`form:has(input[name="prospect_id"][value="${selected}"])`);
  await stageForm().getByLabel("Seuraava tutkimusvaihe", { exact: true }).selectOption("RESEARCH");
  await stageForm().getByRole("button", { name: "Tallenna vaihe", exact: true }).click();
  await stageForm().getByLabel("Seuraava tutkimusvaihe", { exact: true }).selectOption("QUALIFICATION");
  await stageForm().getByRole("button", { name: "Tallenna vaihe", exact: true }).click();
  await page.goto("/workspace/crm/revenue?id=" + selected);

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
  await page.goto("/workspace/crm/operations");
  await stageForm().getByLabel("Seuraava tutkimusvaihe", { exact: true }).selectOption("APPROVED");
  await stageForm().getByRole("button", { name: "Tallenna vaihe", exact: true }).click();
  await page.goto("/workspace/crm/revenue?id=" + selected);

  await form("opportunity").getByLabel("Nimi", { exact: true }).fill("Testimahdollisuus");
  await form("opportunity").getByLabel("Seuraava toimenpide").fill("Varmista sovittu yhteydenotto");
  await form("opportunity").getByRole("button").click();
  await expect(page.getByRole("heading", { name: "Testimahdollisuus" })).toBeVisible();
  await page.goto("/workspace/crm/sales-record");
  await page.getByLabel("Oma myyntimahdollisuus", { exact: true }).selectOption({ label: "Testimahdollisuus" });
  await page.getByRole("button", { name: "Avaa", exact: true }).click();
  for (const label of ["Nykytilanne", "Tarve", "Budjetti", "Päätöksentekijä", "Aikataulu"])
    await page.getByLabel(label, { exact: true }).fill("Synthetic recorded discovery");
  await page.getByRole("button", { name: "Tallenna tarvekartoitus", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Kirjaus tallennettiin." })).toBeVisible();
  const recordedUrl = page.url();
  for (const path of [
    recordedUrl,
    "http://127.0.0.1:3100/workspace/crm/operations",
    "http://127.0.0.1:3100/workspace/crm/contact-import",
  ]) {
    for (const [width, height] of [
      [1280, 800],
      [320, 568],
    ]) {
      await page.setViewportSize({ width, height });
      for (const theme of ["light", "dark"]) {
        await page.evaluate((value) => localStorage.setItem("gh-os-theme", value), theme);
        await page.goto(path);
        await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
        const issues = await page.evaluate(async () => {
          const axe = (
            window as unknown as { axe: { run(options: unknown): Promise<{ violations: { id: string }[] }> } }
          ).axe;
          return (
            await axe.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })
          ).violations.map((v) => v.id);
        });
        expect(issues).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.screenshot({
          path: info.outputPath(`${new URL(path).pathname.split("/").at(-1)}-${width}-${theme}.png`),
          fullPage: true,
        });
      }
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.goto("/workspace/crm/revenue?id=" + selected);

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
  await shift.getByLabel("Seuraava vaihe").selectOption({ label: "Testineuvottelu" });
  await shift.getByLabel("Seuraava toimenpide", { exact: true }).fill("Valmistele neuvottelu");
  await shift.getByRole("button", { name: "Tallenna vaihesiirto", exact: true }).click();
  await page.goto("/workspace/sales/kanban");
  const column = page
    .getByRole("heading", { name: /Testineuvottelu/ })
    .locator("..")
    .locator("..");
  await expect(column.getByRole("link", { name: "Testimahdollisuus", exact: true })).toBeVisible();
  await expect(column.getByText("Seuraavaksi: Valmistele neuvottelu", { exact: true })).toBeVisible();

  await page.screenshot({ path: info.outputPath("sales-kanban-desktop.png"), fullPage: true });
  await page.goto("/workspace/crm/revenue?id=" + selected);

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
  await expect(page.locator("table").nth(1).getByRole("link", { name: "Tutkimusyritys", exact: true })).toHaveCount(0);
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

test("intake research separates four buckets and forms noncontactable canonical identity from reviewed source", async ({
  page,
}, info) => {
  const a = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(a.email);
  await page.getByLabel("Salasana", { exact: true }).fill(a.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(a.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio", exact: true }).click();
  for (const [bucket, name] of [
    ["verify", "Intake verify synthetic"],
    ["linked", "Intake linked synthetic"],
    ["blocked", "Intake blocked synthetic"],
    ["unidentified", "Intake unidentified synthetic"],
  ]) {
    await page.goto(`/workspace/crm/research?bucket=${bucket}`);
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    const groups = page.getByRole("navigation", { name: "Tutkimusjonon ryhmät", exact: true });
    for (const label of ["Linkitetyt", "Tunnistamattomat", "Varmennettavat", "Estetyt"])
      await expect(groups.getByRole("link", { name: new RegExp("^" + label) })).toBeVisible();
    if (bucket === "blocked")
      await expect(page.getByRole("link", { name: "Tarkasta yritysidentiteetti" })).toHaveCount(0);
  }
  await page.getByLabel("Hae lähderivin nimellä").fill("unidentified");
  await page.getByRole("button", { name: "Hae lähderivit" }).click();
  await expect(page.getByRole("heading", { name: "Intake unidentified synthetic" })).toBeVisible();
  await page.getByRole("link", { name: "Tarkasta yritysidentiteetti", exact: true }).click();
  const form = page.getByRole("form", { name: "Varmennettu yritysidentiteetti", exact: true });
  // Valid synthetic checksum, NOT an external identity lookup or customer record.
  const stem = "5678901";
  const rem = [7, 9, 10, 5, 8, 4, 2].reduce((sum, w, i) => sum + w * Number(stem[i]), 0) % 11;
  const bid = stem + "-" + (rem === 0 ? 0 : 11 - rem);
  await form.getByLabel("Varmennettu Y-tunnus", { exact: true }).fill(bid);
  await form.getByLabel("Varmennettu virallinen nimi", { exact: true }).fill("Varmennettu lähdeyritys");
  await form.getByLabel("Tarkastetun lähteen yksityinen dokumenttiviite").fill("synthetic-private-doc-identity");
  await form.getByLabel("Tarkastuksen perustelu").fill("Synthetic operator source checked for this exact identity");
  await form.getByRole("checkbox").check();
  for (const [width, theme] of [
    [320, "light"],
    [1280, "dark"],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate((t) => {
      document.documentElement.dataset.ghTheme = t;
      document.documentElement.classList.toggle("dark", t === "dark");
    }, theme);
    await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
    const issues = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run(): Promise<{ violations: { id: string }[] }> } }).axe;
      return (await axe.run()).violations.map((v) => v.id);
    });
    expect(issues).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`intake-${width}-${theme}.png`), fullPage: true });
  }
  await form.getByRole("button", { name: "Muodosta tai linkitä varmennettu yritysidentiteetti" }).click();
  await expect(page.getByRole("heading", { name: "Varmennettu lähdeyritys", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Ei kontaktointikelpoinen.", { exact: false })).toBeVisible();
  await page.goto("/workspace/crm/research?bucket=linked");
  const row = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "Intake unidentified synthetic", exact: true }) });
  await expect(row.getByRole("link", { name: "Avaa yritysrekisterin tietue" })).toBeVisible();
  await page.goto("/workspace/crm/queue");
  await expect(page.getByRole("link", { name: "Varmennettu lähdeyritys", exact: true })).toHaveCount(0);
});
