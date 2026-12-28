import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/auth",
  outputDir: "test-results/auth",
  testMatch: [
    "auth.spec.ts",
    "workspace.spec.ts",
    "contract.spec.ts",
    "frontend-final.spec.ts",
    "reauthentication.spec.ts",
    "workspace-shell.spec.ts",
    "navigation-http.spec.ts",
    "role-home-http.spec.ts",
  ],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120000,
  use: { baseURL: "http://127.0.0.1:3100", viewport: { width: 1280, height: 800 }, trace: "off", screenshot: "off" },
  reporter: "list",
});
