import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
for (const scenario of ["changed SQL", "unexpected migration"]) {
  test(`manifest denies ${scenario} before applying unreviewed SQL`, async () => {
    const directory = await mkdtemp(join(tmpdir(), "gh-manifest-"));
    try {
      await mkdir(join(directory, "scripts"));
      await cp(join(root, "scripts/database-foundation.mjs"), join(directory, "scripts/database-foundation.mjs"));
      await cp(join(root, "supabase"), join(directory, "supabase"), { recursive: true });
      await symlink(join(root, "node_modules"), join(directory, "node_modules"), "dir");
      const manifest = JSON.parse(await readFile(join(directory, "supabase/migration-manifest.json"), "utf8"));
      if (scenario === "changed SQL") {
        await writeFile(join(directory, "supabase/migrations", manifest.migrations[0].file), "select 'unreviewed';");
      } else {
        await writeFile(join(directory, "supabase/migrations/20990101000000_unreviewed.sql"), "select 'unreviewed';");
      }
      const result = spawnSync(process.execPath, [join(directory, "scripts/database-foundation.mjs"), "test"], {
        encoding: "utf8",
        timeout: 30000,
      });
      assert.equal(result.error, undefined);
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, scenario === "changed SQL" ? /Migration changed:/ : /Migration order differs/);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
}
