import { expect, type Page, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

import { readFile } from "node:fs/promises";
import { join } from "node:path";

const url = process.env.GH_TEST_AUTH_URL;
if (!url || new URL(url).hostname !== "127.0.0.1") throw Error("Local fixture only");
async function login(page: Page) {
  const a = await fetch(`${url}/_fixture`).then((r) => r.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(a.email);
  await page.getByLabel("Salasana", { exact: true }).fill(a.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(a.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio" }).click();
  return a;
}
async function pdfDownload(page: Page, label: string, output: string) {
  const done = page.waitForEvent("download");
  await page.getByRole("link", { name: label, exact: true }).click();
  const download = await done;
  await download.saveAs(output);
  const path = await download.path();
  expect(path).toBeTruthy();
  const pdf = await PDFDocument.load(await readFile(path ?? ""));
  expect(pdf.getPageCount()).toBeGreaterThan(0);
}
test("phase1 catalog release, immutable offer persistence, self approval denied and real PDF", async ({
  page,
}, info) => {
  await login(page);
  const switcher = page.getByRole("button", { name: /Siirry näkymään Ctrl/ });
  await expect(switcher).toBeVisible();
  await switcher.click();
  const command = page.getByRole("dialog", { name: "Siirry näkymään", exact: true });
  await command.getByLabel("Hae näkymää").fill("uusi tarjous");
  await expect(command.getByRole("link", { name: "Uusi tarjous", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(switcher).toBeFocused();
  await page.keyboard.press("Control+k");
  await expect(command).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/workspace/commercial/catalog");
  const catalog = page.getByRole("form", { name: "Tallenna uusi katalogiversio" });
  await catalog.getByLabel("Katalogikoodi").fill("synthetic");
  await catalog.getByLabel("Versio", { exact: true }).fill("1");
  await catalog
    .getByLabel("Versioon lukittavat ehdot")
    .fill("Synteettiset hyväksytyt testiehdot. Ei tuotantohinnasto.");
  await catalog.getByLabel("Tuotekoodi", { exact: true }).fill("SYN");
  await catalog.getByLabel("Palvelun nimi", { exact: true }).fill("Testipalvelu");
  await catalog.getByLabel("Palvelun kuvaus", { exact: true }).fill("Synteettinen palvelu");
  await catalog.getByLabel("Laskutusyksikkö", { exact: true }).fill("kpl");
  await catalog.getByLabel("Veroton yksikköhinta (€)", { exact: true }).fill("1.01");
  await catalog.getByLabel("ALV (%)", { exact: true }).fill("25.50");
  await catalog.getByRole("button", { name: "Tallenna uusi katalogiversio", exact: true }).click();
  await page.goto("/workspace/commercial/catalog");
  const productText = await page.getByText(/tuotetunniste/).textContent();
  const id = productText?.match(/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}/)?.[0];
  expect(id).toBeTruthy();
  await page.getByRole("button", { name: "Hyväksy katalogi ja hinnasto" }).click();
  await page.goto("/workspace/sales/kanban");
  const pipelineAction = page.getByRole("link", { name: "Luo tarjous", exact: true });
  await expect(pipelineAction).toHaveAttribute("href", /generator\?company=.+&opportunity=.+/);
  await pipelineAction.click();
  await expect(page.getByText(/Asiakas: Tutkimusyritys/)).toBeVisible();
  await page.goto("/workspace/crm/companies");
  await page
    .getByRole("table", { name: "Yritysrekisterin taulukko" })
    .getByRole("link", { name: "Tutkimusyritys", exact: true })
    .click();
  const nextAction = page.getByRole("region", { name: "Seuraava toimenpide", exact: true });
  await expect(nextAction.getByRole("link", { name: "Luo tarjous", exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("company-next-action-desktop.png"), fullPage: true });
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("company-next-action-mobile.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await nextAction.getByRole("link", { name: "Luo tarjous", exact: true }).click();
  await expect(page.getByText(/Asiakas: Tutkimusyritys/)).toBeVisible();
  await expect(page.getByLabel("Tarjouksen nimi")).toHaveValue(/Tutkimusyritys/);
  const offer = page.getByRole("form", { name: "Tallenna tarjousversio" });
  await offer.getByLabel("Oma hyväksytty myyntimahdollisuus").selectOption({ label: "Kaupallinen testimahdollisuus" });
  await offer.getByLabel("Tarjouksen nimi").fill("Synteettinen tarjous");
  await offer.getByRole("button", { name: "Seuraava", exact: true }).click();
  await offer.getByLabel("Julkaistu katalogi ja hinnasto").selectOption({ label: "synthetic / 1" });
  await offer.getByLabel("Testipalvelu – määrä (kpl)", { exact: true }).fill("3");
  for (let step = 0; step < 4; step++) await offer.getByRole("button", { name: "Seuraava", exact: true }).click();
  await offer.getByRole("button", { name: "Tallenna tarjousversio", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Synteettinen tarjous / versio 1" })).toBeVisible();
  await expect(page.getByText(/3,80/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Hyväksy tarjousversio" })).toHaveCount(0);
  const href = await page.getByRole("link", { name: "Lataa tarjous-PDF" }).getAttribute("href");
  const offerId = new URL(href ?? "/", "http://127.0.0.1:3100").searchParams.get("id");
  const self = await page.request.post("/workspace/commercial/save", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: { action: "approve", offer_id: offerId ?? "", reason: "self" },
    maxRedirects: 0,
  });
  expect(self.status()).toBe(403);
  await pdfDownload(page, "Lataa tarjous-PDF", info.outputPath("offer.pdf"));
  await page.screenshot({ path: info.outputPath("offer-desktop.png"), fullPage: true });
});
test("phase2 independent approval, idempotent contract conversion and guarded PDF", async ({ page }, info) => {
  await login(page);
  await page.goto("/workspace/commercial/offers");
  await expect(page.getByText(/Sisäisesti hyväksytty/)).toBeVisible();
  const convert = page.getByRole("form", { name: "Muodosta sopimusluonnos" });
  await convert.getByRole("button").click();
  await page.getByRole("button", { name: "Muodosta sopimusluonnos" }).click();
  await page.goto("/workspace/commercial/contracts");
  await expect(page.getByRole("link", { name: "Lataa sopimusluonnos-PDF" })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Tutkimusyritys", exact: true })).toBeVisible();
  await expect(page.getByText(/^SOP-(?:[0-9A-Z]{5}-){4}[0-9A-Z]{5}$/)).toBeVisible();
  await pdfDownload(page, "Lataa sopimusluonnos-PDF", info.outputPath("contract-draft.pdf"));
  await expect(page.getByText("Tila: Luonnos", { exact: false })).toBeVisible();
  const sent = page.getByRole("button", { name: "Kirjaa tila: Lähetetty" }).locator("..");
  await sent.getByLabel("Lähetyksen todenne (HTTPS-linkki)").fill("https://example.invalid/synthetic-sent");
  await sent.getByLabel("Todenteen kuvaus").fill("Synteettinen testilähetys");
  await sent.getByLabel(/Olen tarkastanut todisteen itse/).check();
  await sent.getByRole("button", { name: "Kirjaa tila: Lähetetty" }).click();
  await expect(page.getByText("Tila: Lähetetty", { exact: false })).toBeVisible();
  await expect(
    page.getByText("Allekirjoitusta ei ole varmennettu. Alkuperäinen PDF säilyy muuttumattomana.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Allekirjoitus varmennettu:/)).toHaveCount(0);

  await page.goto("/workspace/crm/companies");
  await page.getByRole("table", { name: "Yritysrekisterin taulukko" }).getByRole("link").first().click();
  await expect(page.getByRole("link", { name: "Synteettinen tarjous · v1", exact: true })).toBeVisible();
  await expect(page.getByText(/Sisäisesti hyväksytty/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Sopimusluonnos (PDF)", exact: true })).toBeVisible();
  await expect(
    page.getByText("Sopimus-PDF säilyy luonnosversiona. Tilamerkintä ei vahvista allekirjoitusta tai maksua.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.goto("/workspace/commercial/contracts");

  const accepted = page.getByRole("form", { name: "Kirjaa tila: Hyväksytty", exact: true });
  await accepted.getByLabel("Asiakkaan kirjallinen hyväksyntä (HTTPS-linkki)").fill("https://example.invalid/accepted");
  await accepted.getByLabel("Todenteen kuvaus").fill("Synteettinen asiakkaan hyväksyntä");
  await accepted.getByLabel(/Olen tarkastanut todisteen itse/).check();
  await accepted.getByRole("button").click();
  const signature = page.getByRole("form", { name: "Varmenna allekirjoitus", exact: true });
  await signature.getByLabel("Allekirjoituspäivä", { exact: true }).fill("2026-10-25");
  await signature.getByLabel("Kellonaika Suomessa", { exact: true }).fill("03:30");
  expect(
    await signature.locator('[name="signed_time"]').evaluate((input: HTMLInputElement) => input.validity.valid),
  ).toBe(false);
  await signature.getByLabel("Syksyn kellonsiirron toistuva tunti").selectOption("later");
  expect(
    await signature.locator('[name="signed_time"]').evaluate((input: HTMLInputElement) => input.validity.valid),
  ).toBe(true);
  await signature.getByLabel("Allekirjoitetun asiakirjan HTTPS-todenne").fill("https://example.invalid/signed");
  await signature.getByLabel(/Olen tarkastanut todennettavan osapuolten/).check();

  for (const [width, height] of [
    [1280, 800],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    for (const theme of ["light", "dark"]) {
      await page.evaluate((value) => localStorage.setItem("gh-os-theme", value), theme);
      await page.reload();
      await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
      const problems = await page.evaluate(async () => {
        const axe = (window as unknown as { axe: { run(o: unknown): Promise<{ violations: { id: string }[] }> } }).axe;
        return (
          await axe.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })
        ).violations.map((v) => v.id);
      });
      expect(problems).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(`${width}-${theme}-contract.png`), fullPage: true });
    }
  }
  const contractId = await signature.locator('input[name="contract_id"]').inputValue();
  const invalid = await page.request.post("/workspace/commercial/save", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: {
      action: "contract-signature",
      contract_id: contractId,
      signed_date: "2026-03-29",
      signed_time: "03:30",
      signed_occurrence: "earlier",
      evidence_reference: "https://example.invalid/signed",
      verified: "on",
    },
    maxRedirects: 0,
  });
  expect(invalid.status()).toBe(400);
  await signature.getByLabel("Allekirjoituspäivä", { exact: true }).fill("2026-10-25");
  await signature.getByLabel("Kellonaika Suomessa", { exact: true }).fill("03:30");
  await signature.getByLabel("Syksyn kellonsiirron toistuva tunti").selectOption("later");
  await signature.getByLabel("Allekirjoitetun asiakirjan HTTPS-todenne").fill("https://example.invalid/signed");
  await signature.getByLabel(/Olen tarkastanut todennettavan osapuolten/).check();
  const saved = page.waitForResponse((response) => response.url().endsWith("/workspace/commercial/save"));
  await signature.getByRole("button", { name: "Varmenna allekirjoitus", exact: true }).click();
  expect((await saved).status()).toBe(303);
  await expect(page.getByText(/Allekirjoitus varmennettu: 25.10.2026/)).toBeVisible();
});
