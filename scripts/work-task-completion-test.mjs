import { PGlite } from "@electric-sql/pglite";

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const candidate = await readFile(
  new URL("../supabase/candidates/gh_os_work_task_completion_v1.sql", import.meta.url),
  "utf8",
);
const owner = "10000000-0000-4000-8000-000000000011";
const colleague = "10000000-0000-4000-8000-000000000012";
const org = "20000000-0000-4000-8000-000000000001";
const otherOrg = "20000000-0000-4000-8000-000000000002";
const task = "90000000-0000-4000-8000-000000000001";

const db = new PGlite();
const asRole = async (role, uid = "") => {
  await db.exec(`reset role; set role ${role}; set request.jwt.claim.sub='${uid}'`);
};
const completeTask = (outcome, evidence) =>
  db.query(
    `update public.work_tasks
       set status='done', completed_at=now(), completion_outcome=$1, completion_evidence=$2
     where id=$3 and organization_id=$4 and assigned_to=$5 and status='in_progress'
     returning id,status,completion_outcome,completion_evidence`,
    [outcome, evidence, task, org, owner],
  );
let assertions = 0;

try {
  await db.exec(`
    create role authenticated nologin; create role anon nologin; create role service_role nologin bypassrls;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
    $$;
    grant usage on schema auth to authenticated, anon, service_role;
    grant execute on function auth.uid() to authenticated, anon, service_role;
    create table public.organizations(id uuid primary key);
    create table public.memberships(organization_id uuid not null, profile_id uuid not null, primary key(organization_id, profile_id));
    -- Models live public.work_tasks (created outside supabase/migrations) and its existing privileges/policies only.
    create table public.work_tasks(
      id uuid primary key, organization_id uuid not null, assigned_to uuid not null, created_by uuid,
      title text not null, description text, status text not null default 'open', due_at timestamptz,
      priority int not null default 3, completed_at timestamptz,
      foreign key(organization_id, assigned_to) references public.memberships(organization_id, profile_id)
    );
    alter table public.work_tasks enable row level security;
    grant select on public.work_tasks to authenticated;
    grant insert (id, organization_id, assigned_to, created_by, title, description, due_at, priority, status)
      on public.work_tasks to authenticated;
    grant update (title, description, due_at, priority, status, completed_at) on public.work_tasks to authenticated;
    create policy fixture_assignee_read on public.work_tasks for select to authenticated
      using(assigned_to=auth.uid());
    create policy fixture_assignee_insert on public.work_tasks for insert to authenticated
      with check(assigned_to=auth.uid());
    create policy fixture_assignee_update on public.work_tasks for update to authenticated
      using(assigned_to=auth.uid()) with check(assigned_to=auth.uid());
    insert into public.organizations values ('${org}'), ('${otherOrg}');
    insert into public.memberships values ('${org}','${owner}'), ('${org}','${colleague}'), ('${otherOrg}','${owner}');
    insert into public.work_tasks(id, organization_id, assigned_to, title, status, priority)
      values ('${task}', '${org}', '${owner}', 'Synthetic task', 'open', 3);
  `);

  // Applied twice: the reviewed migration must be safe to re-run.
  await db.exec(candidate);
  await db.exec(candidate);
  assertions += 1;

  const columns = await db.query(
    `select column_name, data_type, is_nullable from information_schema.columns
      where table_schema='public' and table_name='work_tasks'
        and column_name in ('completion_outcome','completion_evidence') order by column_name`,
  );
  assert.deepEqual(columns.rows, [
    { column_name: "completion_evidence", data_type: "text", is_nullable: "YES" },
    { column_name: "completion_outcome", data_type: "text", is_nullable: "YES" },
  ]);
  assertions += 1;

  const constraints = await db.query(
    `select conname from pg_constraint
      where conrelid='public.work_tasks'::regclass and contype='c'
        and conname in ('work_tasks_completion_outcome_length','work_tasks_completion_evidence_length')
      order by conname`,
  );
  assert.deepEqual(
    constraints.rows.map((row) => row.conname),
    ["work_tasks_completion_evidence_length", "work_tasks_completion_outcome_length"],
  );
  assertions += 1;

  const privileges = (
    await db.query(`select
      has_column_privilege('authenticated','public.work_tasks','completion_outcome','SELECT') as auth_select_outcome,
      has_column_privilege('authenticated','public.work_tasks','completion_evidence','UPDATE') as auth_update_evidence,
      has_column_privilege('anon','public.work_tasks','completion_outcome','SELECT') as anon_select_outcome,
      has_column_privilege('anon','public.work_tasks','completion_outcome','UPDATE') as anon_update_outcome,
      has_column_privilege('service_role','public.work_tasks','completion_outcome','UPDATE') as service_update_outcome`)
  ).rows[0];
  assert.deepEqual(privileges, {
    auth_select_outcome: true,
    auth_update_evidence: true,
    anon_select_outcome: false,
    anon_update_outcome: false,
    service_update_outcome: true,
  });
  assertions += 1;

  await asRole("authenticated", owner);
  const probe = await db.query(
    `select id, completion_outcome, completion_evidence from public.work_tasks where organization_id=$1 limit 1`,
    [org],
  );
  assert.equal(probe.rows.length, 1);
  assert.equal(probe.rows[0].completion_outcome, null);
  assert.equal(probe.rows[0].completion_evidence, null);
  assertions += 1;

  await db.query(`update public.work_tasks set status='in_progress' where id=$1`, [task]);

  await assert.rejects(completeTask("ok", "approved by email"), (error) => error.code === "23514");
  await assert.rejects(completeTask("   ab   ", "approved by email"), (error) => error.code === "23514");
  await assert.rejects(completeTask("a".repeat(501), "approved by email"), (error) => error.code === "23514");
  await assert.rejects(completeTask("Customer approved", "x"), (error) => error.code === "23514");
  await assert.rejects(completeTask("Customer approved", "   "), (error) => error.code === "23514");
  await assert.rejects(completeTask("Customer approved", "y".repeat(501)), (error) => error.code === "23514");
  assertions += 1;

  const untouched = await db.query(
    `select status, completion_outcome, completion_evidence from public.work_tasks where id=$1`,
    [task],
  );
  assert.deepEqual(untouched.rows[0], { status: "in_progress", completion_outcome: null, completion_evidence: null });
  assertions += 1;

  await assert.rejects(
    db.query(`update public.work_tasks set assigned_to=$1 where id=$2`, [colleague, task]),
    (error) => error.code === "42501",
  );
  assertions += 1;

  const completed = await completeTask("Customer approved the offer", "https://example.invalid/approval");
  assert.equal(completed.rows.length, 1);
  assert.deepEqual(completed.rows[0], {
    id: task,
    status: "done",
    completion_outcome: "Customer approved the offer",
    completion_evidence: "https://example.invalid/approval",
  });
  assertions += 1;

  await asRole("authenticated", colleague);
  const hidden = await db.query(`select id, completion_outcome, completion_evidence from public.work_tasks`);
  assert.equal(hidden.rows.length, 0);
  const blocked = await db.query(
    `update public.work_tasks set completion_outcome='Colleague overwrite' where id=$1 returning id`,
    [task],
  );
  assert.equal(blocked.rows.length, 0);
  assertions += 1;

  const servicePrivileges = (
    await db.query(`select
      has_column_privilege('service_role','public.work_tasks','completion_outcome','SELECT') as select_outcome,
      has_column_privilege('service_role','public.work_tasks','completion_outcome','UPDATE') as update_outcome,
      has_column_privilege('service_role','public.work_tasks','completion_evidence','SELECT') as select_evidence,
      has_column_privilege('service_role','public.work_tasks','completion_evidence','UPDATE') as update_evidence`)
  ).rows[0];
  assert.deepEqual(servicePrivileges, {
    select_outcome: true,
    update_outcome: true,
    select_evidence: true,
    update_evidence: true,
  });
  assertions += 1;

  await asRole("authenticated", owner);

  const boundary = await db.query(
    `update public.work_tasks set completion_outcome=$1, completion_evidence='ok' where id=$2 returning char_length(completion_outcome) as length`,
    ["a".repeat(500), task],
  );
  assert.equal(boundary.rows[0].length, 500);
  assertions += 1;

  console.log(
    `PASS ${assertions} work-task completion migration assertions on disposable memory, no production connection.`,
  );
} finally {
  await db.close();
}
