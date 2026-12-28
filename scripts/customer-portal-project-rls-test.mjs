import { PGlite } from "@electric-sql/pglite";

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const db = new PGlite();
const uid = (n) => "40000000-0000-4000-8000-" + String(n).padStart(12, "0");
const [a, b, revoked, org, otherOrg, c1, c2, c3] = Array.from({ length: 8 }, (_, i) => uid(i + 1));
const children = ["deliverables", "documents", "content", "approvals", "leads", "invoices"];
const tables = ["projects", ...children];
const table = (t) => "public.customer_portal_" + t;
let checks = 0;
const eq = (a, b) => {
  assert.deepEqual(a, b);
  checks++;
};
const denied = async (p) => {
  await assert.rejects(p);
  checks++;
};
const read = (f) => readFile(new URL("../supabase/tests/portal/" + f, import.meta.url), "utf8");
async function subject(user, anonymous = false) {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)", [
    user,
    JSON.stringify({ is_anonymous: anonymous }),
  ]);
  await db.exec("SET ROLE authenticated");
}
async function titles(t) {
  return (await db.query("SELECT title FROM " + table(t) + " ORDER BY title")).rows.map((r) => r.title);
}
try {
  await db.exec(await read("production-policy-fixture.sql"));
  await db.exec(await read("project-policy-fixture.sql"));
  for (const user of [a, b, revoked]) await db.query("INSERT INTO auth.users VALUES($1)", [user]);
  for (const [o, c] of [
    [org, c1],
    [org, c2],
    [otherOrg, c3],
  ])
    await db.query("INSERT INTO crm_companies(organization_id,id) VALUES($1,$2)", [o, c]);
  for (const [u, o, c, status] of [
    [a, org, c1, "active"],
    [b, org, c2, "active"],
    [b, otherOrg, c3, "active"],
    [revoked, org, c1, "revoked"],
  ]) {
    await db.query(
      "INSERT INTO customer_portal_access(organization_id,company_id,user_id,invited_email,status,activated_at,revoked_at) VALUES($1,$2,$3::uuid,$3::uuid::text||'@example.invalid',$4,CASE WHEN $4='active' THEN now() END,CASE WHEN $4='revoked' THEN now() END)",
      [o, c, u, status],
    );
  }
  for (const [o, c, s, status] of [
    [org, c1, "digital_launch", "active"],
    [org, c1, "social_media", "revoked"],
    [org, c2, "digital_launch", "active"],
    [otherOrg, c3, "digital_launch", "active"],
  ]) {
    await db.query(
      "INSERT INTO customer_portal_service_entitlements(organization_id,company_id,service_code,status,revoked_at) VALUES($1,$2,$3,$4,CASE WHEN $4='revoked' THEN now() END)",
      [o, c, s, status],
    );
  }
  const specs = [
    [org, c1, "digital_launch", "own-published", "past"],
    [org, c1, "digital_launch", "own-draft", null],
    [org, c1, "digital_launch", "own-future", "future"],
    [org, c1, "social_media", "revoked-service", "past"],
    [org, c2, "digital_launch", "other-company", "past"],
    [otherOrg, c3, "digital_launch", "other-org", "past"],
  ];
  for (const [i, [o, c, s, title, state]] of specs.entries()) {
    const id = uid(20 + i);
    await db.query(
      "INSERT INTO customer_portal_projects(id,organization_id,company_id,service_code,title,source_system,source_id,project_code,published_at) VALUES($1,$2,$3,$4,$5,'fixture',$5,$5,CASE WHEN $6='past' THEN now()-interval '1 day' WHEN $6='future' THEN now()+interval '1 day' ELSE null END)",
      [id, o, c, s, title, state],
    );
    for (const t of children) {
      await db.query(
        "INSERT INTO " +
          table(t) +
          "(organization_id,company_id,service_code,title,source_system,source_id,project_id,published_at) VALUES($1,$2,$3,$4,'fixture',$4,$5,now()-interval '1 day')",
        [o, c, s, title, id],
      );
      if (i === 0) {
        await db.query(
          "INSERT INTO " +
            table(t) +
            "(organization_id,company_id,service_code,title,source_system,source_id,project_id,published_at) VALUES($1,$2,$3,'draft-child','fixture','draft-child',$4,null),($1,$2,$3,'future-child','fixture','future-child',$4,now()+interval '1 day')",
          [o, c, s, id],
        );
      }
    }
  }
  await subject(a);
  for (const t of tables) {
    eq(await titles(t), ["own-published"]);
    await denied(db.query("UPDATE " + table(t) + " SET title='tamper'"));
    await denied(db.query("DELETE FROM " + table(t)));
    await denied(db.query("INSERT INTO " + table(t) + " DEFAULT VALUES"));
  }
  await denied(db.query("SELECT * FROM customer_portal_sync_runs"));
  await subject(b);
  for (const t of tables) eq(await titles(t), ["other-company", "other-org"]);
  for (const [u, anon] of [
    [revoked, false],
    [a, true],
  ]) {
    await subject(u, anon);
    for (const t of tables) eq(await titles(t), []);
  }
  await db.exec("RESET ROLE; SET ROLE anon");
  for (const t of tables) await denied(db.query("SELECT * FROM " + table(t)));
  await db.exec("RESET ROLE");
  await denied(
    db.query(
      "INSERT INTO customer_portal_content(organization_id,company_id,service_code,title,source_system,source_id,project_id) VALUES($1,$2,'digital_launch','bad-link','fixture','bad-link',$3)",
      [org, c1, uid(24)],
    ),
  );
  await db.query(
    "UPDATE customer_portal_service_entitlements SET status='revoked',revoked_at=now() WHERE organization_id=$1 AND company_id=$2 AND service_code='digital_launch'",
    [org, c1],
  );
  await subject(a);
  for (const t of tables) eq(await titles(t), []);
  console.log(
    "PASS customer project RLS: " +
      checks +
      " checks; own, other company, other organization, unpublished parent/child, future publication, revoked, anonymous, writes and FK.",
  );
} finally {
  await db.close();
}
