import { expect, test } from "@playwright/test";

import { randomBytes } from "node:crypto";
import { join } from "node:path";

const url = process.env.GH_TEST_AUTH_URL;
if (!url || new URL(url).hostname !== "127.0.0.1") throw new Error("Local fixture only");
const fixture = () => fetch(`${url}/_fixture`).then((r) => r.json());
const control = (body: Record<string, unknown>) =>
  fetch(`${url}/_control`, { method: "POST", body: JSON.stringify(body) });
test.beforeEach(async () => {
  await control({ reset: true });
});

test("forgot-password has indistinguishable account responses and fixed redirect", async ({ request, page }) => {
  const data = await fixture();
  for (const email of [data.email, "absent@example.invalid", "invalid"]) {
    const result = await request.post("/auth/recover", {
      headers: { Origin: "http://127.0.0.1:3100" },
      form: { email, next: "https://example.invalid" },
      maxRedirects: 0,
    });
    expect(result.status()).toBe(303);
    expect(result.headers().location).toBe("http://127.0.0.1:3100/auth/forgot-password?sent=true");
    expect(result.headers()["set-cookie"]).toBeUndefined();
  }
  expect((await fixture()).lastRecoveryRedirect).toBe("http://127.0.0.1:3100/auth/reset-password");
  await page.goto("/auth/forgot-password?sent=true");
  await expect(page.getByRole("status")).toContainText("Jos osoitteeseen");
  const csrf = await request.post("/auth/recover", {
    headers: { Origin: "https://example.invalid" },
    form: { email: data.email },
    maxRedirects: 0,
  });
  expect(csrf.status()).toBe(403);
});

test("recovery GET is non-consuming; reset is one-use and cannot enter workspace", async ({ page, request }) => {
  const data = await fixture();
  const password = randomBytes(24).toString("base64url");
  await page.goto(`/auth/reset-password?token_hash=${data.recovery}&type=recovery`);
  await page.reload();
  expect((await fixture()).recoveryUsed).toBe(false);
  await page.getByLabel("Uusi salasana", { exact: true }).fill(password);
  await page.getByLabel("Salasana uudelleen", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Vaihda salasana", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?status=reset$/);
  expect((await page.context().cookies()).filter((c) => c.name.startsWith("gh-os-auth"))).toHaveLength(0);
  await page.goto("/workspace");
  await expect(page).toHaveURL(/\/login/);
  const repeat = await request.post("/auth/reset-password/complete", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: { token_hash: data.recovery, password, confirm: password },
    maxRedirects: 0,
  });
  expect(repeat.headers().location).toContain("status=invalid");
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(data.email);
  await page.getByLabel("Salasana", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Kirjaudu sisään" }).click();
  await expect(page).toHaveURL(/\/auth\/select-organization$/);
});

test("invalid, invite and missing recovery tokens cannot reset a password", async ({ request, page }) => {
  const data = await fixture();
  const password = randomBytes(24).toString("hex");
  for (const token of ["", randomBytes(32).toString("hex"), data.invite]) {
    const result = await request.post("/auth/reset-password/complete", {
      headers: { Origin: "http://127.0.0.1:3100" },
      form: { token_hash: token, password, confirm: password },
      maxRedirects: 0,
    });
    expect(result.headers().location).toContain("status=invalid");
    expect(String(result.headers()["set-cookie"])).not.toMatch(/base64-/);
  }
  await page.goto("/auth/reset-password");
  await expect(page.getByRole("heading", { name: "Palautuslinkki ei kelpaa" })).toBeVisible();
});

test("member-less user stays pending across every workspace route and POST", async ({ page }) => {
  const data = await fixture();
  await control({ noMemberships: true });
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(data.email);
  await page.getByLabel("Salasana", { exact: true }).fill(data.password);
  await page.getByRole("button", { name: "Kirjaudu sisään" }).click();
  await expect(page).toHaveURL(/\/auth\/pending$/);
  for (const route of [
    "/workspace",
    "/workspace/profile",
    "/workspace/settings",
    "/workspace/organization/members",
    "/auth/select-organization",
  ]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/auth\/pending$/);
    await expect(page.getByRole("heading", { name: "Jäsenyys odottaa hyväksyntää" })).toBeVisible();
  }
  const denied = await page.request.post("/workspace/profile/save", {
    headers: { Origin: "http://127.0.0.1:3100" },
    form: { display_name: "Forbidden" },
    maxRedirects: 0,
  });
  expect(denied.status()).toBe(303);
  expect(denied.headers().location).toContain("/auth/pending");
  await control({ noMemberships: false });
  await page.getByRole("link", { name: "Tarkista jäsenyys uudelleen" }).click();
  await expect(page).toHaveURL(/\/auth\/select-organization$/);
});

test("explicit 403 and 404 return real status codes and canonical login works", async ({ request, page }) => {
  for (const status of [403, 404]) {
    const result = await request.get(`/${status}`);
    expect(result.status()).toBe(status);
    expect(result.headers()["cache-control"]).toContain("no-store");
    expect(await result.text()).not.toContain("organization_id");
  }
  await page.goto("/auth/login");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("link", { name: "Unohtuiko salasana?" })).toBeVisible();
});

test("new auth and error routes are accessible on mobile and desktop", async ({ page }) => {
  const data = await fixture();
  for (const [width, height] of [
    [1280, 800],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    for (const path of [
      "/auth/forgot-password",
      `/auth/reset-password?token_hash=${data.recovery}&type=recovery`,
      "/403",
      "/404",
    ]) {
      await page.goto(path);
      await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
      const issues = await page.evaluate(async () => {
        const axe = (window as unknown as { axe: { run(options: unknown): Promise<{ violations: { id: string }[] }> } })
          .axe;
        return (
          await axe.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })
        ).violations.map((x) => x.id);
      });
      expect(issues).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
});
