import { startAuthFixture } from "../tests/auth/fixture";
import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

async function main() {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const httpOnly = process.argv.includes("--navigation-http");
  const roleHomeOnly = process.argv.includes("--role-home");
  const memberDirectoryOnly = process.argv.includes("--member-directory");
  const navigationOnly = httpOnly || roleHomeOnly || memberDirectoryOnly || process.argv.includes("--navigation");
  const fixture = await startAuthFixture();
  const env = {
    ...process.env,
    GH_OS_AUTH_ENABLED: "true",
    GH_OS_APP_ORIGIN: "http://127.0.0.1:3100",
    NEXT_PUBLIC_SUPABASE_URL: fixture.url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: fixture.key,
    GH_TEST_AUTH_URL: fixture.url,
    NEXT_TELEMETRY_DISABLED: "1",
    PLAYWRIGHT_HOST_PLATFORM_OVERRIDE: process.env.PLAYWRIGHT_HOST_PLATFORM_OVERRIDE,
  };
  const run = async (args: string[]) => {
    const child = spawn(process.execPath, args, { cwd: root, env, stdio: "inherit" });
    const [status] = await once(child, "exit");
    if (status !== 0) throw new Error(`Test command failed (${status})`);
  };
  let server: ChildProcess | undefined;
  const stop = async () => {
    if (!server || server.exitCode !== null || server.signalCode !== null) return;
    const exited = once(server, "exit");
    server.kill("SIGTERM");
    await exited;
  };
  const start = async (enabled: boolean) => {
    server = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3100"],
      { cwd: root, env: { ...env, GH_OS_AUTH_ENABLED: String(enabled) }, stdio: "inherit" },
    );
    for (let attempt = 0; attempt < 60; attempt++) {
      if (server.exitCode !== null) throw new Error("Server did not start");
      try {
        if ((await fetch("http://127.0.0.1:3100/login")).ok) return;
      } catch {
        /* Wait for local server. */
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    throw new Error("Server startup timed out");
  };
  try {
    await run(["node_modules/next/dist/bin/next", "build", ...(navigationOnly ? ["--webpack"] : [])]);
    await start(true);
    if (navigationOnly) {
      const files = memberDirectoryOnly
        ? ["workspace.spec.ts", "--grep", "member directory displays active names"]
        : httpOnly
          ? ["navigation-http.spec.ts"]
          : roleHomeOnly
            ? ["role-home-http.spec.ts", "--grep", "role homes show scoped|management overview shows"]
            : [
              "navigation-http.spec.ts",
              "role-home-http.spec.ts",
              "workspace-shell.spec.ts",
              "frontend-final.spec.ts",
              "--grep",
              "role homes show scoped|role homes render|six-menu navigation HTTP|grouped permission nav|mobile drawer|dirty profile|operational navigation excludes|permission isolation|registered subroutes resolve",
            ];
      await run(["node_modules/@playwright/test/cli.js", "test", "--config=playwright.auth.config.ts", ...files]);
      return;
    }
    await run([
      "node_modules/@playwright/test/cli.js",
      "test",
      "--config=playwright.auth.config.ts",
      "--grep-invert=@disabled",
    ]);
    await stop();
    await start(false);
    await run([
      "node_modules/@playwright/test/cli.js",
      "test",
      "--config=playwright.auth.config.ts",
      "--grep=@disabled",
      "--output=test-results/auth-disabled",
    ]);
  } finally {
    await stop();
    await fixture.stop();
  }
}

main().catch(() => {
  console.error("Auth E2E run failed. Inspect the failed check; no production connection was used.");
  process.exitCode = 1;
});
