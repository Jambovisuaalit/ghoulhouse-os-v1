import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Local checks only. Does not accept a remote database URL, link Supabase, set Vercel envs or deploy.
const root = fileURLToPath(new URL("../", import.meta.url));
const commands = [
  ["lint", ["node_modules/@biomejs/biome/bin/biome", "lint"]],
  ["repository check", ["node_modules/@biomejs/biome/bin/biome", "check"]],
  ["route types", ["node_modules/next/dist/bin/next", "typegen"]],
  ["TypeScript", ["node_modules/typescript/bin/tsc", "--noEmit"]],
  ["migration manifest rejection", ["--test", "scripts/migration-manifest.test.mjs"]],
  ["SQL and tenant boundaries", ["scripts/database-foundation.mjs", "test"]],
  ["generated type drift", ["scripts/database-foundation.mjs", "check-types"]],
  ["server authorization", ["--experimental-strip-types", "--test", "supabase/tests/rbac/authorization.test.mjs"]],
  ["production build", ["node_modules/next/dist/bin/next", "build"]],
];
for (const [label, args] of commands) {
  console.log(`CHECK ${label}`);
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  });
  if (result.status !== 0) {
    console.error(`FAIL ${label}`);
    process.exit(result.status ?? 1);
  }
}
console.log("PASS local EU bootstrap checks; NOT a hosted-CI or production-readiness attestation");
