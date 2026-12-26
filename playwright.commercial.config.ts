import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/commercial",
  testMatch: "*.spec.ts",
  workers: 1,
  retries: 0,
  timeout: 60000,
  use: { baseURL: "http://127.0.0.1:3100", viewport: { width: 1280, height: 800 } },
  reporter: "list",
  outputDir: "test-results/commercial",
});
