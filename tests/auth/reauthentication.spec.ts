import { expect, type Page, test } from "@playwright/test";

import { randomBytes } from "node:crypto";
import { join } from "node:path";

const base = process.env.GH_TEST_AUTH_URL;
if (!base || new URL(base).hostname !== "127.0.0.1") throw Error("Local fixture only");
const fixture = () => fetch(`${base}/_fixture`).then((r) => r.json());
const control = (body: Record<string, unknown>) =>
  fetch(`${base}/_control`, { method: "POST", body: JSON.stringify(body) });
const secret = () => randomBytes(24).toString("base64url");
test.beforeEach(async () => {
  await control({ reset: true });
});
async function signin(page: Page) {
  const a = await fixture();
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(a.email);
  await page.getByLabel("Salasana", { exact: true }).fill(a.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await expect(page).toHaveURL(/\/auth\/select-organization$/);
  return a;
}
test("logged-in session cannot activate or reset password without one-time token", async ({ page }) => {
  await signin(page);
  const value = secret();
  for (const route of ["/auth/password", "/auth/reset-password/complete", "/auth/confirm"]) {
    const response = await page.request.post(route, {
      headers: { Origin: "http://127.0.0.1:3100" },
      form: { password: value, confirm: value },
      maxRedirects: 0,
    });
    expect(response.headers().location).toContain("status=invalid");
  }
  expect((await fixture()).passwordUpdates).toBe(0);
  await page.goto("/auth/invite?activate=true");
  await expect(page.getByRole("heading", { name: "Virheellinen kutsu" })).toBeVisible();
});
test("normal password change requires current password, logs out, rejects old password and permits new login", async ({
  page,
}) => {
  const a = await signin(page);
  await page.goto("/auth/change-password");
  await expect(page.getByRole("heading", { name: "Vaihda salasana", exact: true })).toBeVisible();
  const value = secret();
  await page.getByLabel("Nykyinen salasana", { exact: true }).fill(secret());
  await page.getByLabel("Uusi salasana", { exact: true }).fill(value);
  await page.getByLabel("Salasana uudelleen", { exact: true }).fill(value);
  await page.getByRole("button", { name: "Vaihda salasana", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "ei voitu vahvistaa" })).toBeVisible();
  expect((await fixture()).passwordUpdates).toBe(0);
  await page.getByLabel("Nykyinen salasana", { exact: true }).fill(a.password);
  await page.getByLabel("Uusi salasana", { exact: true }).fill(value);
  await page.getByLabel("Salasana uudelleen", { exact: true }).fill(value);
  await page.getByRole("button", { name: "Vaihda salasana", exact: true }).click();
  await expect(page).toHaveURL(/status=password_changed$/);
  expect((await page.context().cookies()).filter((c) => c.name.startsWith("gh-os-auth") && c.value)).toHaveLength(0);
  await page.getByLabel("Sähköposti", { exact: true }).fill(a.email);
  await page.getByLabel("Salasana", { exact: true }).fill(a.password);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await expect(page).toHaveURL(/status=invalid$/);
  await page.getByLabel("Sähköposti", { exact: true }).fill(a.email);
  await page.getByLabel("Salasana", { exact: true }).fill(value);
  await page.getByRole("button", { name: "Kirjaudu sisään", exact: true }).click();
  await expect(page).toHaveURL(/\/auth\/select-organization$/);
});
test("expired invite/recovery cannot change password, GET never consumes and purpose swapping denied", async ({
  page,
  request,
}) => {
  const a = await fixture();
  await control({ inviteExpired: true, recoveryExpired: true });
  const value = secret();
  for (const [path, token] of [
    ["/auth/password", a.invite],
    ["/auth/reset-password/complete", a.recovery],
    ["/auth/password", a.recovery],
    ["/auth/reset-password/complete", a.invite],
  ]) {
    const response = await request.post(path, {
      headers: { Origin: "http://127.0.0.1:3100" },
      form: { token_hash: token, password: value, confirm: value },
      maxRedirects: 0,
    });
    expect(response.headers().location).toContain("status=invalid");
  }
  expect((await fixture()).passwordUpdates).toBe(0);
  await page.goto(`/auth/invite?token_hash=${a.invite}&type=invite`);
  await page.reload();
  expect((await fixture()).consumed).toBe(false);
});
test("password pages retain CSP baseline, keyboard labels and mobile/desktop accessibility", async ({ page }, info) => {
  const a = await signin(page);
  for (const [width, height] of [
    [1280, 800],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    for (const path of [
      "/auth/change-password",
      `/auth/invite?token_hash=${a.invite}&type=invite`,
      `/auth/reset-password?token_hash=${a.recovery}&type=recovery`,
    ]) {
      const response = await page.goto(path);
      expect(response?.headers()["content-security-policy"]).toContain("form-action 'self'");
      await page.addScriptTag({ path: join(process.cwd(), "node_modules/axe-core/axe.min.js") });
      const violations = await page.evaluate(async () => {
        const axe = (window as unknown as { axe: { run(o: unknown): Promise<{ violations: { id: string }[] }> } }).axe;
        return (
          await axe.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })
        ).violations.map((v) => v.id);
      });
      expect(violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (path === "/auth/change-password")
        await page.screenshot({ path: info.outputPath(`${width}-password-change.png`), fullPage: true });
    }
  }
});
