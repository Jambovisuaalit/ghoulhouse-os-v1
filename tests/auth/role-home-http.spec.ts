import { expect, test } from "@playwright/test";

import { helsinkiWeekWindow, helsinkiWorkWindow } from "../../src/lib/dashboard/role-home";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

const fixtureURL = process.env.GH_TEST_AUTH_URL;
if (!fixtureURL || new URL(fixtureURL).hostname !== "127.0.0.1") throw new Error("Local fixture required");
const origin = "http://127.0.0.1:3100";
const headers = { Origin: origin };
const control = async (data: Record<string, unknown>) => {
  const response = await fetch(`${fixtureURL}/_control`, { method: "POST", body: JSON.stringify(data) });
  expect(response.ok).toBe(true);
};

test("role homes show scoped database rows, daily buckets, access denial and database failure", async ({ request }) => {
  await control({ reset: true });
  await control({ roleHomeData: true, permissions: ["sales.read"] });
  const a = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
  expect(
    (
      await request.post("/auth/sign-in", {
        headers,
        form: { email: a.email, password: a.password },
        maxRedirects: 0,
      })
    ).status(),
  ).toBe(303);
  expect(
    (
      await request.post("/workspace/organization", {
        headers,
        form: { organization_id: a.orgA },
        maxRedirects: 0,
      })
    ).status(),
  ).toBe(303);
  const home = async (url = "/workspace") => {
    const response = await request.get(url);
    expect(response.status()).toBe(200);
    return await response.text();
  };
  const sales = await home();
  expect(sales).toContain("Myynnin työpöytä");
  expect(sales).not.toContain("Työnjako ja yhteinen tavoite");
  expect(sales).not.toContain("3 uutta maksavaa asiakasta");
  expect(sales).not.toContain('data-goal="new_monthly_billing_eur"');
  for (const expected of [
    "oma tänään",
    "oma erääntynyt",
    "oma tuleva",
    "oma aikatauluttamaton",
    "oma vuoro",
    "oma tuleva vuoro",
    "palkaton tauko",
    "oma myyntitehtävä",
    "oma mahdollisuus",
    "oma jonoyritys",
  ]) {
    expect(sales).toContain(`Fixture: ${expected}`);
  }
  expect(sales).toContain("Omat myyntitavoitteet");
  await control({ permissions: ["sales.read", "sales.update"] });
  const tasksResponse = await request.get("/workspace/tasks");
  expect(tasksResponse.status()).toBe(200);
  const ownTasks = await tasksResponse.text();
  expect(ownTasks).toContain("Fixture: oma myyntitehtävä");
  expect(ownTasks).not.toContain("Tehtäviä ei voitu ladata");
  expect(ownTasks).not.toContain("Fixture: kollegan myyntitehtävä");
  expect(ownTasks).toContain("00000000-0000-0000-0000-000000000123");
  expect(sales).toContain("Varmennettujen yritysten jono");
  expect(sales).not.toContain("fixture_kollegan_tavoite");
  expect(sales).not.toContain("fixture_organisaatiotavoite");
  expect(sales).not.toContain("fixture_vieras_tavoite");
  expect(sales).not.toContain("fixture_vanhentunut_tavoite");
  for (const forbidden of [
    "kollegan tänään",
    "kollegan mahdollisuus",
    "kollegan vuoro",
    "kollegan myyntitehtävä",
    "vieras organisaatio",
    "valmis ei näy",
    "peruttu vuoro",
  ]) {
    expect(sales).not.toContain(`Fixture: ${forbidden}`);
  }

  await control({ permissions: ["accounts.read"] });
  const accounts = await home();
  expect(accounts).toContain("Asiakkuuksien työpöytä");
  expect(accounts).toContain("Fixture: oma tänään");
  expect(accounts).toContain("Avaa aktiiviset asiakkaat");
  expect(accounts).toContain("Toimitusrekisteriä ei ole vielä kytketty");
  expect(accounts).not.toContain("Fixture: oma myyntitehtävä");
  expect(accounts).not.toContain("Fixture: kollegan tänään");
  const forbidden = await request.get("/workspace/dashboard/sales");
  if (forbidden.status() === 200) {
    expect(await forbidden.text()).toMatch(/<meta[^>]*http-equiv="refresh"[^>]*content="[^"]*url=\/403"/);
  } else {
    expect(forbidden.status()).toBe(403);
  }

  await control({ permissions: ["management.read"] });
  const limited = await home();
  expect(limited).toContain("Johdon työpöytä");
  expect(limited).not.toContain("Fixture: kollegan tänään");
  expect(limited).not.toContain("Fixture: oma mahdollisuus");
  expect(limited).not.toContain("Fixture: kollegan vuoro");
  expect(limited).not.toContain("fixture_kollegan_tavoite");
  await control({ permissions: ["management.read", "management.write", "sales.read", "accounts.read"] });
  const manager = await home();
  expect(manager).toContain("Fixture: kollegan tänään");
  expect(manager).toContain("Fixture: kollegan mahdollisuus");
  expect(manager).toContain("Fixture: kollegan vuoro");
  expect(manager).toContain("Fixture: kollegan myyntitehtävä");
  expect(manager).toContain("fixture_kollegan_tavoite");
  expect(manager).toContain("fixture_organisaatiotavoite");
  expect(manager).not.toContain("fixture_vieras_tavoite");
  expect(manager).not.toContain("fixture_vanhentunut_tavoite");
  expect(manager).not.toContain("Fixture: vieras organisaatio");
  expect(manager).toContain("Roolikohtaiset työpöydät");
  expect(manager).toContain("Rakenna, myy ja opasta");
  expect(manager).toContain("Avaa Google-kalenteri");
  expect(manager).toContain("3 uutta maksavaa asiakasta");
  expect(manager).toContain('data-goal="new_monthly_billing_eur"');
  expect(manager).toContain("Uusi kuukausilaskutus (alv 0 %)");
  expect(manager).toContain("Tavoite, ei toteuma");
  expect(await home("/workspace/dashboard/accounts")).toContain("Asiakkuuksien työpöytä");
  expect(await home("/workspace/dashboard/sales")).toContain("Myynnin työpöytä");

  await control({ roleHomeForeignData: true });
  const invalid = await home();
  expect(invalid).not.toContain("Fixture: luvaton tietue");
  expect(invalid).toContain("Tehtäviä ei voitu ladata");
  expect(invalid).toContain("Työvuoroja ei voitu ladata");
  expect(invalid).toContain("Myyntitavoitteita ei voitu ladata");
  expect(invalid).not.toContain("fixture_luvaton_tavoite");
  await control({ roleHomeUnavailable: true });
  const failure = await home();
  expect(failure).toContain("Tehtäviä ei voitu ladata");
  expect(failure).not.toContain("Ei avoimia tehtäviä.");
});

test("role homes render desktop and narrow mobile without horizontal overflow", async ({ page }, info) => {
  await control({ reset: true });
  await control({
    permissions: ["management.read", "management.write", "sales.read", "accounts.read"],
    roleHomeData: true,
  });
  const a = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(a.email);
  await page.getByLabel("Salasana", { exact: true }).fill(a.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(a.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio", exact: true }).click();
  for (const [id, title] of [
    ["management", "Johdon työpöytä"],
    ["accounts", "Asiakkuuksien työpöytä"],
    ["sales", "Myynnin työpöytä"],
  ]) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/workspace/dashboard/${id}`);
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath(`${id}-desktop.png`), fullPage: true });
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`${id}-mobile.png`), fullPage: true });
  }
});

test("role homes show scoped seven-day shift window over Helsinki daylight-saving changes", () => {
  expect(helsinkiWeekWindow(new Date("2026-12-30T12:00:00Z"))).toEqual({
    start: "2026-12-27T22:00:00.000Z",
    end: "2027-01-03T22:00:00.000Z",
    day: "2026-12-28",
  });
  expect(helsinkiWorkWindow(new Date("2026-03-29T12:00:00Z"))).toEqual({
    start: "2026-03-28T22:00:00.000Z",
    end: "2026-04-04T21:00:00.000Z",
    day: "2026-03-29",
  });
  expect(helsinkiWorkWindow(new Date("2026-10-25T12:00:00Z"))).toEqual({
    start: "2026-10-24T21:00:00.000Z",
    end: "2026-10-31T22:00:00.000Z",
    day: "2026-10-25",
  });
});

test("management overview shows source times, unknown cash, error states and responsive accessible metrics", async ({
  page,
}, info) => {
  await control({ reset: true });
  await control({ permissions: ["management.read", "management.write", "sales.read"], roleHomeData: true });
  const a = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(a.email);
  await page.getByLabel("Salasana", { exact: true }).fill(a.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(a.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Johdon työpöytä", exact: true })).toBeVisible();
  const metrics = page.getByRole("region", { name: "Johdon liiketoimintatilanne" });
  await expect(metrics.locator("[data-metric]")).toHaveCount(8);
  for (const id of ["ready", "contacts", "won"]) {
    await expect(metrics.locator(`[data-metric=${id}] dd`).first()).toHaveText("23");
    await expect(metrics.locator(`[data-metric=${id}] time`)).toHaveCount(1);
  }
  for (const id of ["cash", "discovery"]) {
    await expect(metrics.locator(`[data-metric=${id}] dd`).first()).toHaveText("Ei saatavilla");
    await expect(metrics.locator(`[data-metric=${id}] time`)).toHaveCount(0);
  }
  await expect(metrics.locator("[data-metric=paid]")).toContainText("Lähdeaineisto päivitetty:");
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
      await page.screenshot({ path: info.outputPath(`management-${width}-${theme}.png`), fullPage: true });
    }
  await control({ roleHomeUnavailable: true });
  await metrics.getByRole("link", { name: "Päivitä tiedot" }).click();
  // The SDK retries 503 responses before resolving the existing loading state.
  await expect(page.getByRole("heading", { name: "Johdon työpöytä", exact: true })).toBeVisible({ timeout: 20000 });
  for (const id of ["ready", "contacts", "won", "offers", "contracts", "paid"]) {
    await expect(page.locator(`[data-metric=${id}] dd`).first()).toHaveText("Ei saatavilla");
    await expect(page.locator(`[data-metric=${id}] time`)).toHaveCount(0);
  }
  await control({ roleHomeUnavailable: false, permissions: ["management.read"] });
  await page.reload();
  await expect(page.locator("[data-metric=ready]")).toContainText("Myyntitietojen lukuoikeus puuttuu");
  await control({ permissions: ["sales.read"] });
  await page.goto("/workspace");
  await expect(page.getByRole("heading", { name: "Myynnin työpöytä", exact: true })).toBeVisible();
  await expect(page.locator("[data-metric]")).toHaveCount(0);
});

test("role homes show scoped personal management help and enforce own-task mutations", async ({ request }) => {
  await control({ reset: true });
  await control({ roleHomeData: true, permissions: ["management.read", "management.write"] });
  const a = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
  expect(
    (
      await request.post("/auth/sign-in", { headers, form: { email: a.email, password: a.password }, maxRedirects: 0 })
    ).status(),
  ).toBe(303);
  expect(
    (
      await request.post("/workspace/organization", { headers, form: { organization_id: a.orgA }, maxRedirects: 0 })
    ).status(),
  ).toBe(303);
  const home = async (url = "/workspace") => await (await request.get(url)).text();
  const initial = await home();
  expect(initial).toContain("Hei, Testikäyttäjä!");
  expect(initial).toContain('data-workspace="personal-operations"');
  expect(initial).toContain("Apua päivittäiseen työhön");
  expect(initial).toContain("Hoida asiakkuudet ja kasvata itsenäistä vastuuta");
  expect(initial).toContain("3 uutta maksavaa asiakasta");
  expect(initial).toContain('data-goal="new_monthly_billing_eur"');
  expect(initial).toContain("Uusi kuukausilaskutus (alv 0 %)");
  expect(initial).toContain('href="https://calendar.google.com/calendar/"');
  expect(initial).not.toContain('href="/workspace/sales/kanban"');
  for (const category of ["Asiakaspalvelu", "Sisältösuunnittelu", "Hallinto", "Myynnin tuki", "Työaikataulu"]) {
    expect(initial).toContain(category);
  }
  expect(initial).not.toContain('href="/workspace/crm/queue"');
  expect(initial).toContain("Organisaation tilanne · avaa tarvittaessa");
  expect(initial).toContain("Lisää oma tehtävä");
  const id = randomUUID();
  const form = {
    action: "create",
    id,
    title: "Fixture: Henkilökohtainen testitehtävä",
    description: "Testi",
    priority: "3",
    due: "",
    assigned_to: a.foreignOrg,
    organization_id: a.orgB,
  };
  const post = (data: Record<string, string>, origin = originForTest) =>
    request.post("/workspace/work-task/save", { headers: { Origin: origin }, form: data, maxRedirects: 0 });
  expect((await post(form, "https://example.invalid")).status()).toBe(403);
  expect((await post(form)).status()).toBe(303);
  expect((await post(form)).status()).toBe(409);
  expect(await home()).toContain(form.title);
  expect((await post({ action: "transition", id: randomUUID(), status: "open", next: "done" })).status()).toBe(409);
  expect((await post({ action: "transition", id, status: "open", next: "in_progress" })).status()).toBe(303);
  expect((await post({ action: "transition", id, status: "open", next: "done" })).status()).toBe(409);
  const finished = await post({ action: "transition", id, status: "in_progress", next: "done" });
  expect(finished.status()).toBe(303);
  const handoffURL = new URL(finished.headers().location ?? "", origin);
  expect(handoffURL.pathname).toBe("/workspace");
  expect(handoffURL.searchParams.get("valmis")).toBe(id);
  const completed = await home(handoffURL.pathname + handoffURL.search);
  expect(completed).toContain("Valmiit omat työtehtävät");
  expect(completed).toContain(form.title);
  expect(completed.slice(completed.indexOf("Valmiit omat työtehtävät"))).toContain(form.title);
  expect(completed).not.toContain("Fixture: kollegan valmis tehtävä");
  expect(completed).toContain("Työ kirjattu valmiiksi");
  const notice = completed.slice(completed.indexOf('aria-label="Tallennettu työ"'));
  expect(notice.slice(0, notice.indexOf("</section>"))).toContain(form.title);
  // An id that is not one of the user's own completed rows never produces a confirmation.
  expect(await home(`/workspace?valmis=${randomUUID()}`)).not.toContain("Työ kirjattu valmiiksi");
  await control({ permissions: ["management.read"] });
  expect(await home()).not.toContain("Lisää oma tehtävä");
  expect((await post({ ...form, id: randomUUID() })).status()).toBe(403);
  await control({ permissions: ["sales.read"] });
  expect(await home()).not.toContain("Apua päivittäiseen työhön");
  expect((await post({ ...form, id: randomUUID() })).status()).toBe(403);
});

test("role homes show scoped focus mode across start, recorded completion and the next action", async ({ request }) => {
  await control({ reset: true });
  await control({ roleHomeData: true, taskOutcomes: true, permissions: ["management.read", "management.write"] });
  const a = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
  expect(
    (
      await request.post("/auth/sign-in", { headers, form: { email: a.email, password: a.password }, maxRedirects: 0 })
    ).status(),
  ).toBe(303);
  expect(
    (
      await request.post("/workspace/organization", { headers, form: { organization_id: a.orgA }, maxRedirects: 0 })
    ).status(),
  ).toBe(303);
  const post = (data: Record<string, string>) =>
    request.post("/workspace/work-task/save", { headers, form: data, maxRedirects: 0 });

  const id = randomUUID();
  const twoDaysAgo = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Helsinki" }).format(
    new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
  );
  expect(
    (
      await post({
        action: "create",
        id,
        title: "Fixture: fokustestin kärkitehtävä",
        description: "",
        priority: "1",
        due: twoDaysAgo,
      })
    ).status(),
  ).toBe(303);

  const focus = await (await request.get("/workspace?focus=1")).text();
  expect(focus).toContain('data-workspace="focus"');
  expect(focus).not.toContain('data-workspace="personal-operations"');
  expect(focus).not.toContain("Fokusnäkymä");
  expect(focus).not.toContain("Lisää oma tehtävä");
  expect(focus).toContain("Näytä koko työpäivä");
  expect(focus).toContain("Jonossa");
  const topCard = focus.slice(focus.indexOf('aria-label="Prioriteetti 1"'));
  expect(topCard.slice(0, topCard.indexOf("</article>"))).toContain("Fixture: fokustestin kärkitehtävä");

  const started = await post({ action: "transition", id, status: "open", next: "in_progress", from: "focus" });
  expect(started.status()).toBe(303);
  const startedURL = new URL(started.headers().location ?? "", origin);
  expect(startedURL.pathname).toBe("/workspace");
  expect(startedURL.searchParams.get("focus")).toBe("1");
  expect(startedURL.searchParams.get("valmis")).toBeNull();

  const finished = await post({
    action: "transition",
    id,
    status: "in_progress",
    next: "done",
    outcome: "Soitto tehty ja tarjous lähetetty",
    evidence: "Asiakas hyväksyi sähköpostilla",
    from: "focus",
  });
  expect(finished.status()).toBe(303);
  const handoffURL = new URL(finished.headers().location ?? "", origin);
  expect(handoffURL.searchParams.get("focus")).toBe("1");
  expect(handoffURL.searchParams.get("valmis")).toBe(id);

  const handedOff = await (await request.get(handoffURL.pathname + handoffURL.search)).text();
  expect(handedOff).toContain('data-workspace="focus"');
  expect(handedOff).toContain("Työ kirjattu valmiiksi");
  const notice = handedOff.slice(handedOff.indexOf('aria-label="Tallennettu työ"'));
  expect(notice.slice(0, notice.indexOf("</section>"))).toContain("Soitto tehty ja tarjous lähetetty");
  expect(notice.slice(0, notice.indexOf("</section>"))).toContain("Asiakas hyväksyi sähköpostilla");
  const nextTop = handedOff.slice(handedOff.indexOf('aria-label="Prioriteetti 1"'));
  expect(nextTop.slice(0, nextTop.indexOf("</article>"))).not.toContain("Fixture: fokustestin kärkitehtävä");
  expect(nextTop.slice(0, nextTop.indexOf("</article>"))).toContain("Fixture: oma erääntynyt");
});
const originForTest = origin;

test("role homes render a focused management workspace and own schedule on mobile", async ({ page }, info) => {
  await control({ reset: true });
  await control({ permissions: ["management.read", "management.write"], roleHomeData: true });
  const a = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(a.email);
  await page.getByLabel("Salasana", { exact: true }).fill(a.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(a.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Hei, Testikäyttäjä!", exact: true })).toBeVisible();
  const home = page.locator('[data-workspace="personal-operations"]');
  await expect(home).toBeVisible();
  await expect(home.getByText("Avoimet tehtävät", { exact: true })).toBeVisible();
  await expect(home.getByText("Viikon työaika", { exact: true })).toBeVisible();
  const expectedHours =
    Date.parse(helsinkiWorkWindow(new Date()).start) + 26 * 3600000 < Date.parse(helsinkiWeekWindow(new Date()).end)
      ? 2
      : 1;
  await expect(home.getByText(`${expectedHours} h`, { exact: true })).toBeVisible();
  await expect(home.getByRole("region", { name: "Omat työtehtävät" })).toContainText("Fixture: oma tänään");
  await expect(home.getByRole("region", { name: "Omat työtehtävät" })).not.toContainText("Fixture: kollegan tänään");
  await expect(home.getByRole("region", { name: "Omat työtehtävät" })).not.toContainText("Fixture: oma valmis tehtävä");
  await home.getByText("Valmiit omat työtehtävät", { exact: false }).first().click();
  await expect(home.getByText("Fixture: oma valmis tehtävä", { exact: true })).toBeVisible();
  await expect(home.locator("#tyoaikataulu")).toContainText("Fixture: oma vuoro");
  await expect(home.getByText("Fixture: kollegan tänään", { exact: true })).not.toBeVisible();
  await expect(home.getByRole("link", { name: "Myyntijono", exact: true })).toHaveCount(0);
  for (const width of [1280, 320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const theme of ["light", "dark"]) {
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
        document.documentElement.classList.toggle("dark", value === "dark");
      }, theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(`personal-operations-${width}-${theme}.png`), fullPage: true });
    }
  }
  const quick = page.getByRole("navigation", { name: "Pikavalinnat" });
  for (const name of ["Etusivu", "Kalenteri", "Tehtävät", "Ohjeet"])
    await expect(quick.getByRole("link", { name, exact: true })).toBeVisible();
  await quick.getByRole("link", { name: "Kalenteri", exact: true }).click();
  await expect(page).toHaveURL(/#tyoaikataulu$/);
  await quick.getByRole("link", { name: "Tehtävät", exact: true }).click();
  await expect(page).toHaveURL(/#omat-tyotehtavat$/);
  await quick.getByRole("link", { name: "Ohjeet", exact: true }).click();
  await expect(page).toHaveURL(/#tyon-ohjeet$/);
  await home.getByText("Organisaation tilanne · avaa tarvittaessa", { exact: true }).click();
  await expect(home.getByText("Fixture: kollegan tänään", { exact: true })).toBeVisible();
});

test("role homes show scoped content planning tabs, draft mutations and authorization", async ({
  page,
  request,
}, info) => {
  await control({ reset: true });
  await control({ permissions: ["management.read", "management.write"], roleHomeData: true, contentData: true });
  const a = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
  const company = a.contentCompany;
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(a.email);
  await page.getByLabel("Salasana", { exact: true }).fill(a.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(a.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio", exact: true }).click();
  await page.goto("/workspace/content");
  await expect(page.getByRole("heading", { name: "Sisältösuunnittelu", exact: true })).toBeVisible();
  for (const name of [
    "Yleiskatsaus",
    "Strategia",
    "Julkaisukalenteri",
    "AI-sisältöavustaja",
    "Materiaalit",
    "Hyväksynnät",
    "Raportointi",
  ])
    await expect(
      page.getByRole("navigation", { name: "Sisältötyökalun välilehdet" }).getByRole("link", { name, exact: true }),
    ).toBeVisible();
  const post = async (form: Record<string, string>, originOverride = origin) =>
    page.request.post("/workspace/content/save", { headers: { Origin: originOverride }, form, maxRedirects: 0 });
  const strategy = {
    action: "strategy-create",
    id: randomUUID(),
    company_id: company,
    objective: "Tavoite",
    audience: "Kohdeyleisö",
    tone: "Premium",
    pillars: "Työmaa",
    monthly_quota: "12",
    quota_notes: "Suunnitelma",
    source_url: "",
    brand_url: "",
    material_url: "",
    notes: "",
    return_tab: "strategy",
    return_month: "2027-01",
  };
  expect((await post(strategy)).status()).toBe(303);
  const draft = {
    action: "post-create",
    id: randomUUID(),
    company_id: company,
    title: "Fixture: sisältöluonnos",
    pillar: "Prosessi",
    channel: "instagram_facebook",
    format: "image",
    scheduled_on: "2027-01-04",
    scheduled_time: "18:00",
    is_adaptation: "false",
    caption: "Testikuvaus",
    cta: "Lisätietoa",
    requirements: "Lupa avoinna",
    source_url: "",
    canva_url: "",
    stage: "draft",
    return_tab: "calendar",
    return_month: "2027-01",
  };
  expect((await post(draft, "https://external.invalid")).status()).toBe(403);
  expect((await post({ ...draft, id: randomUUID(), company_id: a.orgB })).status()).toBe(403);
  expect((await post(draft)).status()).toBe(303);
  await page.goto("/workspace/content?tab=calendar&month=2027-01");
  await expect(page.getByText("Fixture: sisältöluonnos", { exact: true }).last()).toBeVisible();
  await page
    .getByRole("navigation", { name: "Kalenterin näkymä" })
    .getByRole("link", { name: "Viikko", exact: true })
    .click();
  await expect(page).toHaveURL(/view=week/);
  await page.setViewportSize({ width: 320, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect((await page.getByRole("combobox", { name: /Suunnittelukohde/ }).boundingBox())?.width).toBeGreaterThan(200);
  expect((await page.locator('input[name="month"]').boundingBox())?.width).toBeGreaterThan(200);
  await expect(page.getByText("Fixture: sisältöluonnos", { exact: true }).last()).toBeVisible();
  await page.screenshot({ path: info.outputPath("content-mobile.png"), fullPage: true });
  await page.goto("/workspace/content?tab=assistant");
  await expect(page.getByRole("heading", { name: "AI-sisältöavustaja", exact: true })).toBeVisible();
  await expect(page.getByText("Automaattista AI-rajapintaa ei ole kytketty", { exact: false })).toBeVisible();
  const review = {
    action: "review",
    id: draft.id,
    company_id: company,
    revision: "1",
    stage: "approved",
    review_ref: "",
    approval_ref: "",
    rights_status: "pending",
    rights_ref: "",
    return_tab: "approvals",
    return_month: "2027-01",
  };
  expect((await post(review)).status()).toBe(400);
  expect(
    (
      await post({
        ...review,
        approval_ref: "Fixture kirjallinen hyväksyntä",
        rights_status: "confirmed",
        rights_ref: "Fixture lupa",
      })
    ).status(),
  ).toBe(303);
  const pub = {
    action: "publication",
    id: draft.id,
    company_id: company,
    revision: "2",
    published_on: "2026-12-01",
    publication_url: "https://example.invalid/post",
    return_tab: "reporting",
    return_month: "2026-12",
  };
  expect((await post(pub)).status()).toBe(303);
  expect(
    (
      await post({
        action: "metrics",
        id: draft.id,
        company_id: company,
        revision: "3",
        reach: "50",
        engagement: "",
        clicks: "",
        leads: "",
        metrics_source: "",
        return_tab: "reporting",
        return_month: "2026-12",
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await post({
        action: "metrics",
        id: draft.id,
        company_id: company,
        revision: "3",
        reach: "50",
        engagement: "",
        clicks: "",
        leads: "",
        metrics_source: "Fixture: kanavan raportti",
        return_tab: "reporting",
        return_month: "2026-12",
      })
    ).status(),
  ).toBe(303);
  await page.goto("/workspace/content?tab=reporting&month=2026-12");
  await expect(page.getByText("50", { exact: true })).toBeVisible();
  await control({ permissions: ["sales.read", "sales.update"] });
  expect((await post({ ...draft, id: randomUUID() })).status()).toBe(403);
  await page.goto("/workspace/content");
  await expect(page).toHaveURL(/403/);
});

test("role homes show scoped research assignments, handoff and direct route guards", async ({ page }, info) => {
  await control({ reset: true });
  await control({ permissions: ["management.read", "management.write"], roleHomeData: true, researchData: true });
  const a = await fetch(`${fixtureURL}/_fixture`).then((r) => r.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(a.email);
  await page.getByLabel("Salasana", { exact: true }).fill(a.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(a.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio", exact: true }).click();
  await page.goto("/workspace/research");
  await expect(page.getByRole("heading", { name: "Oma tutkimusjono" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fixture: oma tutkimuskohde" })).toBeVisible();
  await expect(page.getByText("Fixture: tiimin tutkimuskohde")).toHaveCount(0);
  await expect(page.getByText("Tutkimus, ei kontaktointilupa")).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: info.outputPath("research-desktop.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: info.outputPath("research-mobile.png"), fullPage: true });
  await page.getByText("Kirjaa tutkimushavainto", { exact: true }).click();
  await page.getByLabel("Julkinen lähdeosoite (HTTPS)").fill("https://example.invalid/research");
  await page.getByLabel("Havainto: identiteetti, palvelu, alue ja henkilöstö").fill("Synthetic company evidence");
  await page.getByLabel("Tutkimushavainnon tyyppi").selectOption("evidence");
  await page.getByRole("button", { name: "Luovuta tarkistettavaksi" }).click();
  await expect(page.getByText("Luovutettu tarkistettavaksi", { exact: true })).toBeVisible();
  await expect(page.getByText("Synthetic company evidence")).toBeVisible();
  await expect(page.getByRole("button", { name: "Luovuta tarkistettavaksi" })).toHaveCount(0);
  const post = (form: Record<string, string>, originOverride = origin) =>
    page.request.post("/workspace/research/save", { headers: { Origin: originOverride }, form, maxRedirects: 0 });
  const data = {
    id: a.researchId,
    revision: "1",
    source_url: "https://example.invalid/research",
    finding: "Replay",
    contact_hint: "",
    assessment: "evidence",
    action: "submit",
  };
  expect((await post(data, "https://example.invalid")).status()).toBe(403);
  expect((await post(data)).status()).toBe(409);
  expect((await post({ ...data, id: a.otherResearchId })).status()).toBe(409);
  await control({ researchForeignData: true });
  await page.goto("/workspace/research");
  await expect(page.getByText("Tutkimusjonoa ei voitu varmentaa.", { exact: false })).toBeVisible();
  await expect(page.getByText("Fixture: vieras tutkimuskohde")).toHaveCount(0);
  await control({ researchForeignData: false, permissions: ["sales.read"] });
  await page.goto("/workspace/research");
  await expect(page).toHaveURL(/\/403/);
  expect((await post(data)).status()).toBe(403);
  await control({ permissions: ["management.read", "management.write", "sales.read"] });
  await page.goto("/workspace/research");
  await expect(page.getByRole("heading", { name: "CRM-tutkimus ja luovutukset" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fixture: tiimin tutkimuskohde" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Luovuta tarkistettavaksi" })).toHaveCount(0);
});
