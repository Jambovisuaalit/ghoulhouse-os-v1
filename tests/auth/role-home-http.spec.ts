import { expect, test } from "@playwright/test";

import { helsinkiWorkWindow } from "../../src/lib/dashboard/role-home";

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
