import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const read = (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8");
let passed = 0;
try {
  await db.exec(await read("supabase/tests/rbac/postgres-auth-fixture.sql"));
  for (const name of (await readdir(new URL("../supabase/migrations/", import.meta.url)))
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (name.includes("_revenue_engine_database_v1"))
      await db.exec(await read("supabase/tests/revenue/upgrade-fixture.sql"));
    await db.exec(await read(`supabase/migrations/${name}`));
  }
  await db.exec(await read("supabase/candidates/gh_contact_eligibility_v1.sql"));
  await db.exec(await read("supabase/tests/revenue/contact-eligibility-test.sql"), {
    onNotice(n) {
      if (n.message?.startsWith("PASS:")) {
        passed++;
        console.log(n.message);
      }
    },
  });
  assert.equal(passed, 25);
  console.log(`PASS ${passed} contact eligibility PostgreSQL assertions on disposable memory`);
} finally {
  await db.close();
}
