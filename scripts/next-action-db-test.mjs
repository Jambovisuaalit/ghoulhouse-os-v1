import { PGlite } from "@electric-sql/pglite";

import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const db = new PGlite();
const read = (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8");
const org = "20000000-0000-4000-8000-000000000001";
const otherOrg = "20000000-0000-4000-8000-000000000002";
const actor = "10000000-0000-4000-8000-000000000001";
const colleague = "10000000-0000-4000-8000-000000000002";
const first = "90000000-0000-4000-8000-000000000001";
const second = "90000000-0000-4000-8000-000000000002";
const third = "90000000-0000-4000-8000-000000000003";
const denied = async (sql, args, codes) => assert.rejects(db.query(sql, args), (error) => codes.includes(error.code));
const snapshot = async () => (await db.query("select public.gh_next_action_snapshot($1) as data", [org])).rows[0].data;
const save = (id, deps = [], revision = 0, impact = 3) =>
  db.query("select public.gh_save_next_action_context($1,'work',$2,$3,$4::jsonb,$5) as revision", [
    org,
    id,
    impact,
    JSON.stringify(deps),
    revision,
  ]);
try {
  await db.exec(await read("supabase/tests/rbac/postgres-auth-fixture.sql"));
  for (const name of (await readdir(new URL("../supabase/migrations/", import.meta.url)))
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (name.includes("_revenue_engine_database_v1"))
      await db.exec(await read("supabase/tests/revenue/upgrade-fixture.sql"));
    await db.exec(await read(`supabase/migrations/${name}`));
  }
  // Model the documented live work_tasks contract in memory only; do not invent a production migration.
  await db.exec(`create table public.work_tasks(id uuid primary key,organization_id uuid,assigned_to uuid,title text,description text,status text,due_at timestamptz,priority integer default 3);
    alter table public.work_tasks enable row level security;
    grant select on public.work_tasks to authenticated;
    create policy fixture_own on public.work_tasks for select to authenticated using(assigned_to=auth.uid() and gh_private.active_member(organization_id));`);
  await db.query(
    "insert into public.work_tasks(id,organization_id,assigned_to,title,status) values($1,$4,$5,'First','open'),($2,$4,$5,'Second','open'),($3,$4,$6,'Colleague secret','open')",
    [first, second, third, org, actor, colleague],
  );
  await db.exec(await read("supabase/candidates/gh_next_action_engine_v1.sql"));
  await db.exec(
    `set role authenticated; set request.jwt.claim.sub='${actor}'; set request.jwt.claims='{"is_anonymous":false}';`,
  );
  assert.equal((await snapshot()).length, 2);
  assert.ok((await snapshot()).every((row) => row.assigned_to === actor));
  assert.equal((await save(first)).rows[0].revision, 1);
  const edge = { kind: "work", id: first };
  assert.equal((await save(second, [edge])).rows[0].revision, 1);
  await assert.rejects(save(first, [{ kind: "work", id: second }], 1), (e) => e.code === "23514");
  await assert.rejects(save(first, [edge], 1), (e) => e.code === "23514");
  await assert.rejects(save(second, [edge, edge], 1), (e) => e.code === "23514");
  await assert.rejects(save(second, [{ kind: "work", id: third }], 1), (e) => e.code === "23514");
  await assert.rejects(
    save(
      second,
      Array.from({ length: 21 }, () => edge),
      1,
    ),
    (e) => e.code === "23514",
  );
  await assert.rejects(save(first, [], 9), (e) => e.code === "40001");
  await assert.rejects(save(third), (e) => e.code === "42501");
  await assert.rejects(save(first, [], 1, 9), (e) => e.code === "23514");
  await denied("select public.gh_next_action_snapshot($1)", [otherOrg], ["42501"]);
  await denied("update public.next_action_context set assigned_to=$1", [colleague], ["42501"]);
  await denied("delete from public.next_action_context", [], ["42501"]);
  assert.equal((await save(first, [], 1, null)).rows[0].revision, 2);
  assert.equal((await snapshot()).find((row) => row.id === first).customer_impact, null);
  await db.exec("reset role");
  const prospect = (
    await db.query(
      "select id from public.prospects where organization_id=$1 and company_id='30000000-0000-4000-8000-000000000001' and assigned_to=$2",
      [org, actor],
    )
  ).rows[0].id;
  const sales = (
    await db.query(
      "insert into public.sales_tasks(organization_id,prospect_id,assigned_to,title) values($1,$2,$3,'Sales prerequisite test') returning id",
      [org, prospect, actor],
    )
  ).rows[0].id;
  await db.exec("set role authenticated");
  await db.query("select public.gh_save_next_action_context($1,'sales',$2,2,$3::jsonb,0)", [
    org,
    sales,
    JSON.stringify([{ kind: "work", id: first }]),
  ]);
  assert.equal((await snapshot()).find((row) => row.kind === "sales").dependencies[0].id, first);
  await assert.rejects(save(first, [{ kind: "sales", id: sales }], 2), (e) => e.code === "23514");
  await db.exec("reset role");
  await db.query("delete from public.next_action_context where kind='sales' and task_id=$1", [sales]);
  await db.query("delete from public.sales_tasks where id=$1", [sales]);
  await db.query("update public.work_tasks set assigned_to=$1 where id=$2", [colleague, first]);
  await db.exec("set role authenticated");
  assert.equal((await snapshot()).length, 1);
  assert.equal((await snapshot())[0].dependencies[0].id, first);
  assert.equal((await db.query("select count(*) as n from public.next_action_context")).rows[0].n, 1);
  await db.exec("reset role");
  await db.query("update public.memberships set status='suspended' where organization_id=$1 and profile_id=$2", [
    org,
    actor,
  ]);
  await db.exec("set role authenticated");
  await denied("select public.gh_next_action_snapshot($1)", [org], ["42501"]);
  await db.exec("reset role; set role anon");
  await denied("select public.gh_next_action_snapshot($1)", [org], ["42501"]);
  await db.exec("reset role");
  // Complete snapshots are required; never silently rank the first 1000 rows.
  await db.query("update public.memberships set status='active' where organization_id=$1 and profile_id=$2", [
    org,
    actor,
  ]);
  await db.query(
    "insert into public.work_tasks select gen_random_uuid(),$1,$2,'Bulk task',null,'open',null,3 from generate_series(1,1000)",
    [org, actor],
  );
  await db.exec("set role authenticated");
  await denied("select public.gh_next_action_snapshot($1)", [org], ["54000"]);
  console.log(
    "PASS: candidate SQL, own-task isolation, cycles, revisions, bounds, reassignment, suspension and anonymous denial (disposable PostgreSQL only)",
  );
} finally {
  await db.close();
}
