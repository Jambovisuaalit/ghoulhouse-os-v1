import { expect, test } from "@playwright/test";

import { join } from "node:path";

const url = process.env.GH_TEST_AUTH_URL;
if (!url || new URL(url).hostname !== "127.0.0.1") throw Error("Local fixture required");

test("one explained action above the fold, dependency completion reranks persisted work, planning is guarded", async ({
  page,
}, info) => {
  const a = await fetch(`${url}/_fixture`).then((r) => r.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(a.email);
  await page.getByLabel("Salasana", { exact: true }).fill(a.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(a.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio", exact: true }).click();
  const card = page.getByRole("region", { name: "Tee seuraavaksi", exact: true });
  await expect(card.getByRole("heading", { name: "Varmenna asiakkaan aineisto", exact: true })).toBeVisible();
  await expect(card.getByText(/Vapauttaa 1 muuta omaa tehtävää/)).toBeVisible();
  for (const width of [1280, 320])
    for (const theme of ["light", "dark"]) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 800 });
      await page.evaluate((value) => localStorage.setItem("gh-os-theme", value), theme);
      await page.reload();
      await expect(card.getByRole("link", { name: "Avaa tehtävä", exact: true })).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
      const problems = await page.evaluate(async () =>
        (
          await (window as unknown as { axe: { run(o: unknown): Promise<{ violations: { id: string }[] }> } }).axe.run({
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
          })
        ).violations.map((v) => v.id),
      );
      expect(problems).toEqual([]);
      await page.screenshot({ path: info.outputPath(`${width}-${theme}-next-action.png`) });
      for (const role of ["sales", "accounts", "management"]) {
        if (role === "accounts") continue; // This synthetic account has no accounts entitlement.
        const response = await page.request.get(`/workspace/dashboard/${role}`);
        expect(response.status()).toBe(200);
        expect(await response.text()).toContain('data-next-action="true"');
      }
    }
  await card.getByRole("link", { name: "Avaa tehtävä", exact: true }).click();
  const planner = page.getByRole("region", { name: "Tehtävän priorisointi", exact: true });
  await expect(planner.getByRole("heading", { name: "Varmenna asiakkaan aineisto", exact: true })).toBeVisible();
  await planner.getByRole("button", { name: "Merkitse valmiiksi", exact: true }).click();
  await expect(card.getByRole("heading", { name: "Toimita asiakkaan julkaisu", exact: true })).toBeVisible();
  await expect(card.locator("[data-next-action-reason]")).toContainText("Kriittinen asiakasvaikutus");
  await card.getByRole("link", { name: "Avaa tehtävä", exact: true }).click();
  await planner.getByText("Vaikutus ja riippuvuudet", { exact: true }).click();
  const form = planner.locator('form[action="/workspace/next-action/save"]');
  const id = await form.locator('[name="id"]').inputValue();
  const cycle = await page.request.post("/workspace/next-action/save", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: { kind: "work", id, revision: "1", impact: "3", [`dep:work:${id}`]: "on" },
    maxRedirects: 0,
  });
  expect(cycle.status()).toBe(400);
  await form.getByLabel("Asiakasvaikutus", { exact: true }).selectOption("2");
  await form.getByRole("button", { name: "Vahvista vaikutus ja riippuvuudet", exact: true }).click();
  await expect(page).toHaveURL(/\/workspace$/);
  const stale = await page.request.post("/workspace/next-action/save", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: { kind: "work", id, revision: "1", impact: "3" },
    maxRedirects: 0,
  });
  expect(stale.status()).toBe(409);
});

async function loginForState(page: import("@playwright/test").Page) {
  const account = await fetch(`${url}/_fixture`).then((response) => response.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(account.email);
  await page.getByLabel("Salasana", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio", exact: true }).click();
}

test("unreviewed work asks for explicit review instead of inventing dependency or customer impact data", async ({
  page,
}) => {
  await loginForState(page);
  const card = page.getByRole("region", { name: "Tee seuraavaksi", exact: true });
  await expect(
    card.getByRole("heading", { name: "Varmenna seuraavan tehtävän lähtötiedot", exact: true }),
  ).toBeVisible();
  await expect(card.getByRole("link", { name: "Avaa tehtävä", exact: true })).toHaveCount(0);
  await card.getByRole("link", { name: "Arvioi tehtävä", exact: true }).click();
  const form = page.locator('form[action="/workspace/next-action/save"]');
  await expect(form.getByLabel("Asiakasvaikutus", { exact: true })).toHaveValue("unknown");
  await form.getByRole("button", { name: "Vahvista vaikutus ja riippuvuudet", exact: true }).click();
  await expect(card.getByRole("heading", { name: "Päivitä sisäinen muistio", exact: true })).toBeVisible();
  await expect(card.getByText(/Asiakasvaikutus: Arvioimatta/)).toBeVisible();
});

test("blocked work is not offered as an actionable or empty queue", async ({ page }) => {
  await loginForState(page);
  const card = page.getByRole("region", { name: "Tee seuraavaksi", exact: true });
  await expect(card.getByRole("heading", { name: "Tehtävät odottavat edeltäviä töitä", exact: true })).toBeVisible();
  await expect(card.getByRole("link", { name: "Avaa tehtävä", exact: true })).toHaveCount(0);
  await expect(card.getByText(/0 arvioimatonta · 1 riippuvuuksia odottavaa/)).toBeVisible();
});

test("unavailable source does not claim that the task queue is empty", async ({ page }) => {
  await loginForState(page);
  await expect(page.getByRole("heading", { name: "Seuraavaa tehtävää ei voitu varmentaa", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ei avoimia omia tehtäviä", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Päivitä suositus", exact: true })).toBeVisible();
});

test("verified empty queue is distinct from blocked or unavailable work", async ({ page }) => {
  await loginForState(page);
  const card = page.getByRole("region", { name: "Tee seuraavaksi", exact: true });
  await expect(card.getByRole("heading", { name: "Ei avoimia omia tehtäviä", exact: true })).toBeVisible();
  await expect(card.getByRole("link", { name: "Avaa tehtävä", exact: true })).toHaveCount(0);
});
