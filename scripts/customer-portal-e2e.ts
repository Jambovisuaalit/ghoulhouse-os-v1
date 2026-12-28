import { chromium } from "@playwright/test";

import { startAuthFixture } from "../tests/auth/fixture";
import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";

async function main() {
  const origin = "http://127.0.0.1:3100";
  const accessId = randomUUID(),
    companyId = randomUUID();
  const both = ["digital_launch", "social_media"];
  let services = [...both];
  let accessActive = true;
  let row: {
    access_id: string;
    current_step: number;
    onboarding_version: number;
    completed_at: string | null;
    skipped_at: string | null;
    updated_at: string;
  } | null = null;
  const currentRow = () => row;
  const fixture = await startAuthFixture(async ({ url, method, body, userId, orgA, accept }) => {
    if (url.pathname === "/rest/v1/customer_portal_access")
      return {
        status: 200,
        data: accessActive ? [{ id: accessId, organization_id: orgA, company_id: companyId, user_id: userId }] : [],
      };
    if (url.pathname === "/rest/v1/customer_portal_service_entitlements") {
      assert.equal(url.searchParams.get("organization_id"), `eq.${orgA}`);
      assert.equal(url.searchParams.get("company_id"), `eq.${companyId}`);
      assert.equal(url.searchParams.get("status"), "eq.active");
      assert.equal(url.searchParams.get("revoked_at"), "is.null");
      return { status: 200, data: services.map((service_code) => ({ service_code })) };
    }
    if (
      url.pathname.startsWith("/rest/v1/customer_portal_") &&
      url.pathname !== "/rest/v1/customer_portal_onboarding"
    ) {
      assert.equal(url.searchParams.get("organization_id"), `eq.${orgA}`);
      assert.equal(url.searchParams.get("company_id"), `eq.${companyId}`);
      const service = url.searchParams.get("service_code")?.slice(3);
      assert.ok(service && services.includes(service));
      assert.equal(url.searchParams.get("published_at"), "not.is.null");
      assert.ok(url.searchParams.getAll("published_at").some((x) => x.startsWith("lte.")));
      if (url.pathname.endsWith("_projects"))
        return {
          status: 200,
          data: [
            {
              id: "fixture-project",
              title: "Verified test project",
              project_code: "FIXTURE-001",
              published_at: "2026-12-27T09:00:00Z",
            },
          ],
        };
      assert.equal(url.searchParams.get("project_id"), "eq.fixture-project");
      return {
        status: 200,
        data: [
          {
            id: "fixture-child",
            title: "Verified test item",
            project_id: "fixture-project",
            published_at: "2026-12-27T09:00:00Z",
            source_system: url.pathname.endsWith("_deliverables") ? "public_website" : "google_drive",
            source_id: url.pathname.endsWith("_deliverables") ? "https://example.com/website" : "unpublished-file-id",
          },
        ],
      };
    }
    if (url.pathname === "/rest/v1/customer_portal_onboarding") {
      if (method === "GET") {
        assert.equal(url.searchParams.get("access_id"), `eq.${accessId}`);
        assert.equal(url.searchParams.get("onboarding_version"), "eq.1");
        return { status: 200, data: accept.includes("vnd.pgrst.object") ? row : row ? [row] : [] };
      }
      if (method === "POST" || method === "PATCH") {
        if (method === "PATCH") {
          assert.equal(url.searchParams.get("access_id"), `eq.${accessId}`);
          assert.equal(url.searchParams.get("onboarding_version"), "eq.1");
          assert.equal(url.searchParams.get("updated_at"), `eq.${row?.updated_at}`);
        } else assert.equal(body.access_id, accessId);
        row = {
          access_id: accessId,
          onboarding_version: 1,
          current_step: Number(body.current_step),
          completed_at: typeof body.completed_at === "string" ? body.completed_at : null,
          skipped_at: typeof body.skipped_at === "string" ? body.skipped_at : null,
          updated_at: new Date().toISOString(),
        };
        assert.ok(!(row.completed_at && row.skipped_at));
        return {
          status: 200,
          data: accept.includes("vnd.pgrst.object") ? { access_id: accessId } : [{ access_id: accessId }],
        };
      }
    }
    return null;
  });
  const env = {
    ...process.env,
    GH_OS_AUTH_ENABLED: "true",
    GH_OS_APP_ORIGIN: origin,
    NEXT_PUBLIC_SUPABASE_URL: fixture.url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: fixture.key,
    GH_OS_CUSTOMER_PORTAL_PREVIEW: "true",
    GH_OS_PORTAL_LOCAL_QA: "true",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  let server: ChildProcess | undefined;
  async function run(args: string[]) {
    const c = spawn(process.execPath, args, { env, stdio: "inherit" });
    const [code] = await once(c, "exit");
    assert.equal(code, 0);
  }
  try {
    if (!process.argv.includes("--skip-build")) await run(["node_modules/next/dist/bin/next", "build", "--webpack"]);
    server = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3100"],
      { env, stdio: "inherit" },
    );
    for (let i = 0; i < 80; i++) {
      try {
        if ((await fetch(`${origin}/portal/sign-in`)).ok) break;
      } catch {
        /* Wait for the local server. */
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    for (const path of [
      "/portal",
      "/portal/website",
      "/portal/social",
      "/portal/onboarding",
      "/portal/documents",
      "/portal/billing",
      "/portal/help",
    ]) {
      const res = await fetch(origin + path, { redirect: "manual" });
      assert.equal(res.status, 303);
      assert.ok(res.headers.get("location")?.endsWith("/portal/sign-in"));
      assert.match(res.headers.get("cache-control") || "", /no-store/);
    }
    for (const path of [
      "/workspace",
      "/workspace/crm/companies",
      "/workspace/finance/invoices",
      "/workspace/admin/users",
      "/workspace/commercial/offers",
    ]) {
      const res = await fetch(origin + path, { redirect: "manual" });
      assert.ok([303, 307, 308].includes(res.status));
      assert.match(res.headers.get("location") || "", /\/login/);
    }
    assert.equal((await fetch(`${origin}/portal/unknown`, { redirect: "manual" })).status, 404);
    const credentials = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
    const browser = await chromium.launch({
      executablePath: process.env.GH_TEST_CHROMIUM_PATH || undefined,
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage", "--no-zygote"],
    });
    try {
      for (const [label, width, height] of [
        ["desktop", 1440, 1000],
        ["mobile", 390, 844],
      ] as const) {
        services = [...both];
        row = null;
        accessActive = true;
        const context = await browser.newContext({
          viewport: { width, height },
          isMobile: label === "mobile",
          hasTouch: label === "mobile",
        });
        const page = await context.newPage();
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(String(e)));
        await page.goto(`${origin}/portal`);
        await page.waitForURL("**/portal/sign-in");
        await page.locator("input[name=email]").fill(credentials.email);
        await page.locator("input[name=password]").fill(credentials.password);
        await page.getByRole("button", { name: "Kirjaudu sisään" }).click();
        await page.waitForURL("**/portal/onboarding");
        await page.getByRole("button", { name: "Jatka" }).click();
        await page.getByText("Vaihe 2/5").waitFor();
        assert.equal(await page.getByTestId("service-digital_launch").count(), 1);
        assert.equal(await page.getByTestId("service-social_media").count(), 1);
        await page.getByRole("button", { name: "Jatka" }).click();
        await page.getByText("Vaihe 3/5").waitFor();
        assert.ok(await page.getByText("Tarkista esikatselulinkki", { exact: false }).isVisible());
        if (label === "desktop") {
          await page.getByRole("button", { name: "Ohita nyt" }).click();
          await page.waitForURL("**/portal");
          assert.ok(await page.getByText("Perehdytys ohitettu").isVisible());
          assert.ok(currentRow()?.skipped_at);
          assert.equal(currentRow()?.completed_at, null);
        } else {
          await page.getByRole("button", { name: "Jatka" }).click();
          await page.getByText("Vaihe 4/5").waitFor();
          await page.getByRole("button", { name: "Jatka" }).click();
          await page.getByText("Vaihe 5/5").waitFor();
          await page.getByRole("button", { name: "Siirry portaaliin" }).click();
          await page.waitForURL("**/portal");
          assert.ok(await page.getByText("Perehdytys suoritettu").isVisible());
          assert.ok(currentRow()?.completed_at);
          assert.equal(currentRow()?.skipped_at, null);
        }
        services = ["digital_launch"];
        await page.reload();
        assert.equal(await page.getByTestId("service-social_media").count(), 0);
        assert.equal(await page.getByTestId("service-digital_launch").count(), 1);
        assert.equal((await page.goto(`${origin}/portal/social`))?.status(), 404);
        assert.equal((await page.goto(`${origin}/portal/website`))?.status(), 200);
        assert.ok(await page.getByText("Verified test project").isVisible());
        assert.ok(await page.getByText("Verified test item").first().isVisible());
        assert.equal(await page.locator('a[href="https://example.com/website"]').count(), 1);
        assert.equal(await page.locator('a[href*="unpublished-file-id"]').count(), 0);
        await page.goto(`${origin}/portal/documents`);
        assert.ok(await page.getByRole("heading", { name: "Asiakirjat", exact: true, level: 1 }).isVisible());
        await page.goto(`${origin}/portal/billing`);
        assert.ok(await page.getByRole("heading", { name: "Laskutus", exact: true, level: 1 }).isVisible());
        assert.ok(await page.getByText("Tyhjä näkymä ei vahvista lasku-", { exact: false }).isVisible());
        await page.goto(`${origin}/portal/help?lang=en`);
        assert.ok(await page.getByRole("heading", { name: "User guides" }).isVisible());
        assert.equal(await page.getByTestId("service-social_media").count(), 0);
        await page.getByRole("link", { name: "Reopen user guides" }).click();
        await page.getByRole("heading", { name: "User guides" }).waitFor();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
        assert.deepEqual(errors, []);
        accessActive = false;
        const denied = await context.request.get(`${origin}/portal`, { maxRedirects: 0 });
        assert.equal(denied.status(), 303);
        assert.match(denied.headers().location, /\/portal\/sign-in\?status=access$/);
        assert.equal((await context.request.get(`${origin}/portal/website`, { maxRedirects: 0 })).status(), 404);
        await page.goto(`${origin}/portal/sign-in`);
        const logout = await context.request.post(`${origin}/portal/sign-out`, {
          form: { lang: "fi" },
          headers: { origin },
          maxRedirects: 0,
        });
        assert.equal(logout.status(), 303);
        assert.match(logout.headers().location, /portal\/sign-in\?status=signedout/);
        await context.close();
        console.log(
          `PASS ${label}: sign-in, Wizard, actual services, direct-route denial, guide reopening, skipped/completed and no overflow`,
        );
      }
    } finally {
      await browser.close();
    }
  } finally {
    if (server && server.exitCode === null && server.signalCode === null) {
      const exited = once(server, "exit");
      server.kill("SIGTERM");
      await exited.catch(() => {
        /* Server already stopped. */
      });
    }
    await fixture.stop();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
