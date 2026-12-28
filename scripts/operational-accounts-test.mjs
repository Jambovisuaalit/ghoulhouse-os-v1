import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const db = new PGlite();
const id = (n) => `90000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(1),
  other = id(2),
  manager = id(3),
  account = id(4),
  seller = id(5),
  foreign = id(6),
  customer = id(7),
  a = id(8),
  b = id(9),
  c = id(10),
  d = id(11);
let checks = 0;
const eq = (a, b) => {
  assert.deepEqual(a, b);
  checks++;
};
const deny = async (p) => {
  await assert.rejects(p);
  checks++;
};
async function subject(user, anonymous = false) {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)", [
    user,
    JSON.stringify({ is_anonymous: anonymous }),
  ]);
  await db.exec("SET ROLE authenticated");
}
const view = (o = org, p = 0) =>
  db.query("select public.gh_operational_accounts($1,$2) as data", [o, p]).then((r) => r.rows[0].data);
try {
  await db.exec(
    await readFile(new URL("../supabase/tests/portal/production-policy-fixture.sql", import.meta.url), "utf8"),
  );
  await db.exec(
    await readFile(new URL("../supabase/tests/portal/project-policy-fixture.sql", import.meta.url), "utf8"),
  );
  await db.exec(`ALTER TABLE public.crm_companies ADD COLUMN name text, ADD COLUMN assigned_to uuid, ADD COLUMN next_action text;
 CREATE TABLE public.profiles(id uuid primary key,display_name text);
 CREATE TABLE public.memberships(organization_id uuid,profile_id uuid,status text,permission text,primary key(organization_id,profile_id));
 CREATE TABLE public.commercial_contract_status(organization_id uuid,company_id uuid,status text);
 CREATE FUNCTION gh_private.active_member(p_org uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT exists(select 1 from public.memberships where organization_id=p_org and profile_id=auth.uid() and status='active') $$;
 CREATE FUNCTION gh_private.has_permission(p_org uuid,p_permission text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT exists(select 1 from public.memberships where organization_id=p_org and profile_id=auth.uid() and status='active' and permission=p_permission) $$;
 GRANT USAGE ON SCHEMA gh_private TO authenticated;
 `);
  for (const [u, o, p] of [
    [manager, org, "management.read"],
    [account, org, "accounts.read"],
    [seller, org, "sales.read"],
    [foreign, other, "management.read"],
  ]) {
    await db.query("insert into public.memberships values($1,$2,'active',$3)", [o, u, p]);
    await db.query("insert into public.profiles values($1,$2)", [u, "Synthetic owner"]);
  }
  await db.query("insert into auth.users values($1)", [customer]);
  for (const [o, co, name] of [
    [org, a, "Operational A"],
    [org, b, "Signed B"],
    [org, c, "Revoked C"],
    [other, d, "Foreign D"],
  ]) {
    await db.query(
      "insert into public.crm_companies(organization_id,id,business_id,name,assigned_to,next_action) values($1,$2,'1234567-1',$3,$4,'Next task')",
      [o, co, name, manager],
    );
    await db.query(
      "insert into public.customer_portal_access(organization_id,company_id,user_id,invited_email,status,activated_at) values($1,$2,$3,'customer@example.invalid','active',now())",
      [o, co, customer],
    );
    await db.query(
      "insert into public.customer_portal_service_entitlements(organization_id,company_id,service_code,status) values($1,$2,'digital_launch','active')",
      [o, co],
    );
    await db.query(
      "insert into public.customer_portal_projects(organization_id,company_id,service_code,title,source_system,source_id,project_code,published_at) values($1,$2,'digital_launch',$3,'fixture',$3,$3,now()-interval '1 day')",
      [o, co, name],
    );
  }
  await db.query("insert into public.commercial_contract_status values($1,$2,'active')", [org, b]);
  await db.query(
    "update public.customer_portal_service_entitlements set status='revoked',revoked_at=now() where organization_id=$1 and company_id=$2",
    [org, c],
  );
  await db.query(
    "insert into public.customer_portal_projects(organization_id,company_id,service_code,title,source_system,source_id,project_code,published_at) values($1,$2,'digital_launch','Future confidential','fixture','future','future',now()+interval '1 day')",
    [org, a],
  );
  await db.exec(
    await readFile(new URL("../supabase/candidates/gh_operational_accounts_v1.sql", import.meta.url), "utf8"),
  );
  await subject(manager);
  const own = await view();
  eq(own.count, 1);
  eq(
    own.rows.map((x) => x.name),
    ["Operational A"],
  );
  eq(own.rows[0].projects.length, 1);
  eq(own.rows[0].owner, "Synthetic owner");
  eq((await view(org, 1)).rows, []);
  await deny(view(other));
  await deny(view(org, -1));
  eq("contracts" in own.rows[0], false);
  eq("invited_email" in own.rows[0], false);
  await subject(account);
  eq((await view()).count, 1);
  await subject(seller);
  await deny(view());
  await subject(customer);
  await deny(view());
  await subject(manager, true);
  await deny(view());
  await subject(foreign);
  eq(
    (await view(other)).rows.map((x) => x.name),
    ["Foreign D"],
  );
  await deny(view(org));
  await db.exec("RESET ROLE; SET ROLE anon");
  await deny(view());
  await db.exec("RESET ROLE");
  await db.query(
    "update public.customer_portal_access set status='revoked',revoked_at=now() where organization_id=$1 and company_id=$2",
    [org, a],
  );
  await subject(manager);
  eq((await view()).count, 0);
  console.log(
    `PASS ${checks} operational accounts checks; staff scope, cross-tenant access, published projects, contract distinction, revocation and anonymous denial.`,
  );
} finally {
  await db.close();
}
