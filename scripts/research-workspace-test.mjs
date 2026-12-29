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
  // Production work_tasks currently predates the repository's reconciled
  // migration manifest. Model only its relevant shape and existing management
  // read policy in the disposable fixture, never create it in production.
  await db.exec(`
    create table public.work_tasks (
      id uuid primary key, organization_id uuid not null, assigned_to uuid not null,
      title text not null, status text not null, due_at timestamptz,
      foreign key(organization_id,assigned_to) references public.memberships(organization_id,profile_id)
    );
    alter table public.work_tasks enable row level security;
    grant select on public.work_tasks to authenticated;
    create policy fixture_management_read on public.work_tasks for select to authenticated
      using(gh_private.has_permission(organization_id,'management.read'));
    -- Mirror the existing live management SELECT policy (not a change to production).
    create policy fixture_crm_management_read on public.crm_companies for select to authenticated
      using(gh_private.has_permission(organization_id,'management.read'));
  `);
  await db.exec(await read("supabase/candidates/gh_research_workspace_v1.sql"));
  await db.exec(await read("supabase/tests/revenue/research-workspace-test.sql"), {
    onNotice(n) {
      if (n.message?.startsWith("PASS:")) {
        passed++;
        console.log(n.message);
      }
    },
  });
  assert.equal(passed, 26);
  console.log(`PASS ${passed} research-assignment PostgreSQL assertions on disposable memory`);
} finally {
  await db.close();
}
