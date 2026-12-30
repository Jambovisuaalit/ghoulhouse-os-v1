/** Only a disposable fixture: in-memory PGlite or fresh, named loopback PostgreSQL 17. */

import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const pg17 = process.argv.includes("--pg17");
if (process.argv.slice(2).some((x) => x !== "--pg17")) throw Error("Only --pg17 is supported");
const localPort = Number(process.env.GH_AGENT_FIXTURE_PORT ?? 5432);
let db;
if (pg17) {
  if (!Number.isInteger(localPort) || localPort < 1024 || localPort > 65535)
    throw Error("Invalid loopback fixture port");
  const client = new pg.Client({
    host: "127.0.0.1",
    port: localPort,
    user: "postgres",
    database: "gh_agent_fixture",
    password: "",
    ssl: false,
    connectionTimeoutMillis: 5000,
  });
  await client.connect();
  const version = (
    await client.query(
      "select current_database() db,current_setting('server_version_num') version,version() label,to_regnamespace('gh_private') private_schema,to_regnamespace('auth') auth_schema",
    )
  ).rows[0];
  if (
    version.db !== "gh_agent_fixture" ||
    !version.version.startsWith("17") ||
    version.private_schema !== null ||
    version.auth_schema !== null
  ) {
    await client.end();
    throw Error("Refusing non-empty/non-PG17 database");
  }
  console.log(version.label);
  db = {
    exec: (sql) => client.query(sql),
    query: async (sql, params) => {
      const r = await client.query(sql, params);
      return { ...r, affectedRows: r.rowCount };
    },
    close: () => client.end(),
  };
} else {
  db = new PGlite();
  console.log((await db.query("select version()")).rows[0].version);
}

const org = "20000000-0000-4000-8000-000000000001",
  other = "20000000-0000-4000-8000-000000000002";
const agent = "10000000-0000-4000-8000-000000000011",
  manager = "10000000-0000-4000-8000-000000000012",
  seller = "10000000-0000-4000-8000-000000000013",
  otherSeller = "10000000-0000-4000-8000-000000000014",
  disabled = "10000000-0000-4000-8000-000000000015";
const id = (n) => "30000000-0000-4000-8000-" + String(n).padStart(12, "0");
const pid = (n) => "40000000-0000-4000-8000-" + String(n).padStart(12, "0");
const req = (n) => "50000000-0000-4000-8000-" + String(n).padStart(12, "0");
const q = (sql, params = []) => db.query(sql, params);
const scalar = async (sql, params = []) => Object.values((await q(sql, params)).rows[0])[0];
async function actor(uid, role = "authenticated", anonymous = false) {
  await db.exec("RESET ROLE");
  await q("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)", [
    uid ?? "",
    JSON.stringify({ is_anonymous: anonymous }),
  ]);
  if (role !== "postgres") await db.exec("SET ROLE " + role);
}
async function owner() {
  await actor(null, "postgres");
}
let pass = 0,
  fail = 0;
async function test(label, fn) {
  try {
    await fn();
    pass++;
    console.log("PASS " + label);
  } catch (e) {
    fail++;
    console.error("FAIL " + label + ": " + (e.message ?? e), e.code ?? "");
  }
}
async function denied(sql, params = [], code = "42501") {
  await assert.rejects(
    q(sql, params),
    (e) => {
      const accepted = Array.isArray(code) ? code : [code];
      if (!accepted.includes(e.code)) console.error("Observed SQLSTATE", e.code, e.message);
      return accepted.includes(e.code);
    },
    "expected SQLSTATE " + code,
  );
}
function biz(n) {
  for (let i = 1000000 + n * 10; i < 1000010 + n * 10; i++) {
    const ds = String(i).split("").map(Number),
      sum = ds.reduce((a, x, j) => a + x * [7, 9, 10, 5, 8, 4, 2][j], 0) % 11;
    if (sum !== 1) return i + "-" + (sum === 0 ? 0 : 11 - sum);
  }
  throw Error("fixture business ID");
}
async function prep(
  company,
  request,
  revision,
  source = "https://example.invalid/evidence",
  finding = "Synthetic sourced observation",
  next = "Prepare internal assessment",
) {
  return (
    await q("select * from public.gh_agent_prepare($1,$2,$3,$4,$5,$6,$7)", [
      org,
      company,
      request,
      revision,
      source,
      finding,
      next,
    ])
  ).rows[0];
}
const queue = async (o = org) => (await q("select * from public.gh_agent_queue($1,20)", [o])).rows;
let catalog, cat2, revision, result;
try {
  const manifest = JSON.parse(await readFile(new URL("supabase/migration-manifest.json", root), "utf8"));
  await db.exec(await readFile(new URL("supabase/tests/rbac/postgres-auth-fixture.sql", root), "utf8"));
  const migrationNames = (await readdir(new URL("supabase/migrations/", root)))
    .filter((x) => /^\d{14}_.+\.sql$/.test(x))
    .sort();
  assert.deepEqual(
    migrationNames,
    manifest.migrations.map((x) => x.file),
  );
  for (const m of manifest.migrations) {
    const sql = await readFile(new URL("supabase/migrations/" + m.file, root), "utf8");
    assert.equal(createHash("sha256").update(sql).digest("hex"), m.sha256);
    await db.exec(sql);
  }
  console.log("BASE " + manifest.migrations.length + " exact manifest migrations, fresh disposable DB");
  // Apply the already published repository contact-eligibility candidate.
  await db.exec(await readFile(new URL("supabase/candidates/gh_contact_eligibility_v1.sql", root), "utf8"));
  await db.exec(await readFile(new URL("supabase/candidates/gh_sales_agent_identity_v1.sql", root), "utf8"));
  console.log("CANDIDATE installed in disposable fixture only");
  for (const [u, o, r] of [
    [agent, org, "sales_agent"],
    [manager, org, "management"],
    [seller, org, "sales"],
    [otherSeller, other, "sales"],
    [disabled, org, "sales_agent"],
  ]) {
    await q("insert into auth.users(id,email) values($1,$2)", [u, "synthetic-" + u.slice(-2) + "@example.invalid"]);
    await q("insert into public.profiles(id,display_name) values($1,$2)", [u, "Synthetic " + r]);
    await q("insert into public.organizations(id,name) values($1,$2) on conflict do nothing", [
      o,
      "Synthetic " + o.slice(-1),
    ]);
    await q("insert into public.memberships(organization_id,profile_id) values($1,$2)", [o, u]);
    await q("insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,$3)", [o, u, r]);
  }
  await q("insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'sales')", [
    org,
    manager,
  ]);
  await q("insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'management')", [
    other,
    otherSeller,
  ]);
  const products = JSON.stringify([
    {
      code: "GROWTH_PILOT_3KK",
      name: "Synthetic Growth Pilot",
      description: "Synthetic V2 fixture; not actual customer data",
      unit: "3 kk pilotti",
      net_unit_cents: 225000,
      tax_basis_points: 2550,
    },
  ]);
  await actor(manager);
  const old = await scalar("select public.gh_commercial_catalog($1,$2,1,$3,$4::jsonb)", [
    org,
    "GROWTH_PILOT",
    "Synthetic old terms",
    products,
  ]);
  await q("select public.gh_commercial_release($1,$2)", [org, old]);
  catalog = await scalar("select public.gh_commercial_catalog($1,$2,2,$3,$4::jsonb)", [
    org,
    "GROWTH_PILOT",
    "Synthetic V2 terms, 8 posts",
    products,
  ]);
  await q("select public.gh_commercial_release($1,$2)", [org, catalog]);
  await owner();
  for (const [u, enabled] of [
    [agent, true],
    [disabled, false],
  ]) {
    await q(
      "insert into gh_private.agent_mandates(organization_id,agent_id,approved_by,approved_catalog_id,starts_at,expires_at,enabled,write_enabled) values($1,$2,$3,$4,now()-interval '1 hour',now()+interval '13 days',$5,true)",
      [org, u, manager, catalog, enabled],
    );
  }
  // 1 + 2 own/eligible; 3 assigned to same-tenant seller; 4 foreign; 5 mismatched owner; 6 stale approval; 7 unassigned.
  for (const [n, o, m] of [
    [1, org, manager],
    [2, org, manager],
    [3, org, manager],
    [4, other, otherSeller],
    [5, org, manager],
    [6, org, manager],
    [7, org, manager],
  ]) {
    await actor(m, "postgres");
    await q(
      "insert into public.crm_companies(id,organization_id,business_id,name,municipality,industry,uusimaa,employees,projects_over_3000,decision_maker_verified,status,status_evidence,customer_check,contact_check,marketing_check) values($1,$2,$3,$4,'Synthetic','remodeling',true,4,true,true,'OK','Fixture evidence','clear','clear','clear')",
      [id(n), o, biz(n), "Synthetic Company " + n],
    );
    await q("insert into public.prospects(id,organization_id,company_id,assigned_to) values($1,$2,$3,null)", [
      pid(n),
      o,
      id(n),
    ]);
    await q(
      "insert into public.crm_contacts(organization_id,company_id,name,email) values($1,$2,'Synthetic contact','contact@example.invalid')",
      [o, id(n)],
    );
    const research = await scalar(
      "insert into public.prospect_research(organization_id,prospect_id,actor_id,source_url,finding) values($1,$2,$3,'https://example.invalid/fixture','Synthetic prior evidence') returning id",
      [o, pid(n), m],
    );
    for (const criterion of ["industry", "region", "employee_count", "project_value", "decision_maker"]) {
      await q(
        "insert into public.prospect_verifications(organization_id,prospect_id,research_id,actor_id,criterion,result,note) values($1,$2,$3,$4,$5,'confirmed','Synthetic confirmation')",
        [o, pid(n), research, m, criterion],
      );
    }
    await q(
      "insert into public.prospect_reviews(organization_id,prospect_id,actor_id,decision,reason) values($1,$2,$3,'OK','Synthetic human approval')",
      [o, pid(n), m],
    );
  }
  await owner();
  await test("administrator allocation uses current approval and exclusive mandate", async () => {
    for (const [n, u] of [
      [1, agent],
      [2, agent],
      [3, seller],
      [4, otherSeller],
      [5, agent],
      [6, agent],
    ]) {
      const o = n === 4 ? other : org;
      await actor(n === 4 ? otherSeller : manager, "postgres");
      await q("update public.crm_companies set assigned_to=$1 where organization_id=$2 and id=$3", [u, o, id(n)]);
      if (n !== 5)
        await q("update public.prospects set assigned_to=$1 where organization_id=$2 and id=$3", [u, o, pid(n)]);
    }
    assert.equal(await scalar("select assigned_to from public.crm_companies where id=$1", [id(1)]), agent);
  });
  await actor(manager, "postgres");
  await test("disabled agent allocation denied", async () =>
    denied("update public.crm_companies set assigned_to=$1 where id=$2", [disabled, id(7)]));
  await test("agent cannot acquire sales role or second organization role", async () => {
    await denied("insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'sales')", [
      org,
      agent,
    ]);
    await denied(
      "insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'sales_agent')",
      [other, agent],
    );
  });
  await test("existing seller cannot be converted into mixed agent role", async () =>
    denied("insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'sales_agent')", [
      org,
      seller,
    ]));
  await test("role UPDATE cannot convert reserved identity to broad sales", async () => {
    await denied(
      "update public.membership_roles set role_code='sales' where organization_id=$1 and profile_id=$2 and role_code='sales_agent'",
      [org, agent],
    );
  });
  await test("agent permission mapping rejects accidentally broadened operator grant", async () => {
    await denied(
      "insert into public.role_permissions(role_code,permission_code) values('sales_agent','sales.update')",
      [],
      "23514",
    );
    await denied(
      "insert into public.role_permissions(role_code,permission_code) values('sales','agent.queue_read')",
      [],
      "23514",
    );
  });
  await test("removing agent role cannot repurpose reserved identity as ordinary sales identity", async () => {
    await db.exec("BEGIN");
    try {
      await q(
        "delete from public.membership_roles where organization_id=$1 and profile_id=$2 and role_code='sales_agent'",
        [org, agent],
      );
      await denied("insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'sales')", [
        org,
        agent,
      ]);
    } finally {
      await db.exec("ROLLBACK");
    }
  });
  await test("executor is NOLOGIN, NOBYPASSRLS, not superuser/CReateRole and no API role membership", async () => {
    const r = (
      await q(
        "select rolcanlogin,rolbypassrls,rolsuper,rolcreaterole,pg_has_role('authenticated','gh_agent_executor','MEMBER') as api_member from pg_roles where rolname='gh_agent_executor'",
      )
    ).rows[0];
    assert.ok(Object.values(r).every((v) => v === false));
  });
  await actor(manager, "postgres");
  await q("update public.crm_companies set municipality='Changed after approval' where id=$1", [id(6)]);
  await actor(seller, "postgres");

  await q(
    "insert into public.sales_pipeline_stages(id,organization_id,code,label,position,outcome,active) values($1,$2,'qualified','Synthetic qualified',10,'open',true),($3,$2,'won','Synthetic won',20,'won',false)",
    [id(101), org, id(102)],
  );
  await q(
    "insert into public.sales_opportunities(id,organization_id,prospect_id,company_id,stage_id,assigned_to,title,next_action) values($1,$2,$3,$4,$5,$6,'Synthetic unrelated seller deal','Synthetic next')",
    [id(103), org, pid(3), id(3), id(101), seller],
  );
  await actor(agent);
  await test("queue returns only approved own dual-assigned companies", async () => {
    const rows = await queue();
    assert.deepEqual(rows.map((x) => x.company_id).sort(), [id(1), id(2)]);
    revision = Number(rows.find((x) => x.company_id === id(1)).approval_revision);
  });
  await test("cross tenant queue denied", () => denied("select * from public.gh_agent_queue($1,20)", [other]));
  await test("foreign catalog denied", () => denied("select * from public.gh_agent_catalog($1)", [other]));
  await test("same tenant foreign owner cannot be written", () =>
    denied("select * from public.gh_agent_prepare($1,$2,$3,1,$4,$5,$6)", [
      org,
      id(3),
      req(3),
      "https://example.invalid/a",
      "Synthetic",
      "Next",
    ]));
  await test("other-tenant company denied using own tenant ID", () =>
    denied("select * from public.gh_agent_prepare($1,$2,$3,1,$4,$5,$6)", [
      org,
      id(4),
      req(4),
      "https://example.invalid/a",
      "Synthetic",
      "Next",
    ]));
  await test("mismatched prospect ownership denied", () =>
    denied("select * from public.gh_agent_prepare($1,$2,$3,1,$4,$5,$6)", [
      org,
      id(5),
      req(5),
      "https://example.invalid/a",
      "Synthetic",
      "Next",
    ]));
  await test("stale human review denied", () =>
    denied("select * from public.gh_agent_prepare($1,$2,$3,2,$4,$5,$6)", [
      org,
      id(6),
      req(6),
      "https://example.invalid/a",
      "Synthetic",
      "Next",
    ]));
  await test("unassigned record denied", () =>
    denied("select * from public.gh_agent_prepare($1,$2,$3,1,$4,$5,$6)", [
      org,
      id(7),
      req(7),
      "https://example.invalid/a",
      "Synthetic",
      "Next",
    ]));
  await test("wrong expected revision denied", () =>
    denied("select * from public.gh_agent_prepare($1,$2,$3,999,$4,$5,$6)", [
      org,
      id(1),
      req(8),
      "https://example.invalid/a",
      "Synthetic",
      "Next",
    ]));
  await test("limit exceeds bounded export", () =>
    denied("select * from public.gh_agent_queue($1,51)", [org], "22023"));
  await test("raw company/contact/review/opportunity/catalog reads are empty under agent JWT", async () => {
    for (const t of [
      "crm_companies",
      "crm_contacts",
      "prospects",
      "prospect_reviews",
      "sales_opportunities",
      "commercial_catalog_versions",
      "commercial_offers",
      "commercial_contract_drafts",
      "suppression_list",
    ]) {
      assert.equal(Number(await scalar("select count(*) from public." + t)), 0, t);
    }
  });
  await test("legacy generic sales and management/finance/HR permissions not granted", async () => {
    for (const p of [
      "sales.read",
      "sales.create",
      "sales.update",
      "management.write",
      "finance.read",
      "hr.read",
      "production.update",
      "technical.update",
    ])
      assert.equal(await scalar("select public.gh_has_permission($1,$2)", [org, p]), false, p);
  });
  await test("agent cannot rename its reserved profile", async () => {
    assert.equal((await q("update public.profiles set display_name='FORGED' where id=$1", [agent])).affectedRows, 0);
  });
  await test("direct company state, ownership or next action update affects zero rows", async () => {
    assert.equal(
      (
        await q("update public.crm_companies set assigned_to=null,next_action='FORGED',status='HOLD' where id=$1", [
          id(1),
        ])
      ).affectedRows,
      0,
    );
  });
  await test("direct fake outbound history denied", () =>
    denied(
      "insert into public.crm_contact_history(organization_id,company_id,kind,channel,note) values($1,$2,'contact','email','FORGED')",
      [org, id(1)],
      ["42501", "23514"],
    ));
  await test("direct forged research denied", () =>
    denied(
      "insert into public.prospect_research(organization_id,prospect_id,source_url,finding) values($1,$2,'https://example.invalid/a','FORGED')",
      [org, pid(1)],
    ));
  await test("direct lead approval denied", () =>
    denied(
      "insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) values($1,$2,'OK','FORGED')",
      [org, pid(1)],
      ["42501", "23514"],
    ));
  await test("direct role escalation denied", () =>
    denied("insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'management')", [
      org,
      agent,
    ]));
  await test("direct suppression delete denied", () =>
    denied("delete from public.suppression_list where organization_id=$1", [org]));
  await test("direct opportunity won/stage updates affect zero rows", async () => {
    assert.equal(
      (
        await q("update public.sales_opportunities set stage_id=$1 where organization_id=$2 and id=$3", [
          id(102),
          org,
          id(103),
        ])
      ).affectedRows,
      0,
    );
    await denied(
      "insert into public.sales_opportunities(organization_id,prospect_id,company_id,stage_id,title,next_action) values($1,$2,$3,$4,'FORGED','Next')",
      [org, pid(1), id(1), id(102)],
      ["42501", "23514"],
    );
  });
  await test("existing commercial release/offer RPC denies agent", async () => {
    await denied("select public.gh_commercial_release($1,$2)", [org, catalog]);
    await denied("select public.gh_commercial_offer($1,$2,$3,'Synthetic','[]'::jsonb,null,$4)", [
      org,
      id(999),
      catalog,
      req(30),
    ]);
  });
  await test("mandate and technical request ledger are not directly readable", async () => {
    await denied("select * from gh_private.agent_mandates");
    await denied("select * from gh_private.agent_preparation_requests");
  });
  await test("only mandated active V2 catalog returned", async () => {
    const rs = (await q("select * from public.gh_agent_catalog($1)", [org])).rows;
    assert.equal(rs.length, 1);
    assert.equal(rs[0].catalog_id, catalog);
    assert.equal(rs[0].version, 2);
    assert.equal(Number(rs[0].net_cents), 225000);
  });
  await test("malformed research source rejected", () =>
    assert.rejects(prep(id(1), req(9), revision, "not a url"), (e) => e.code === "22023"));
  await test("owned preparation saves research and next action and returns exact result", async () => {
    result = await prep(id(1), req(10), revision);
    assert.equal(result.source_url, "https://example.invalid/evidence");
    assert.equal(result.finding, "Synthetic sourced observation");
    assert.equal(result.next_action, "Prepare internal assessment");
    assert.ok(result.research_id);
    assert.equal((await queue()).find((x) => x.company_id === id(1)).next_action, "Prepare internal assessment");
  });
  await test("identical retry returns same research ID; changed payload rejected", async () => {
    assert.equal((await prep(id(1), req(10), revision)).research_id, result.research_id);
    await assert.rejects(
      prep(id(1), req(10), revision, "https://example.invalid/evidence", "Different synthetic payload"),
      (e) => e.code === "23505",
    );
  });
  await owner();
  await test("persisted evidence and audit attest exact actor once; no fake contact or followup", async () => {
    assert.equal(Number(await scalar("select count(*) from public.prospect_research where actor_id=$1", [agent])), 1);
    assert.equal(
      Number(
        await scalar(
          "select count(*) from public.company_events where actor_id=$1 and resource='prospect_research' and record_id=$2",
          [agent, result.research_id],
        ),
      ),
      1,
    );
    assert.equal(Number(await scalar("select count(*) from public.crm_contact_history where actor_id=$1", [agent])), 0);
    assert.equal(
      Number(await scalar("select count(*) from public.sales_tasks where source_contact_id is not null")),
      0,
    );
    assert.equal(await scalar("select status from public.crm_companies where id=$1", [id(1)]), "OK");
  });
  await test("operator cannot enable outbound in this candidate", () =>
    denied("update gh_private.agent_mandates set external_enabled=true where agent_id=$1", [agent], "23514"));
  await db.exec(
    "create function gh_private.synthetic_fail() returns trigger language plpgsql as $$begin if new.next_action='FAIL_INJECTED' then raise exception 'Synthetic failure' using errcode='23514';end if;return new;end$$;create trigger zz_agent_failure before update on public.crm_companies for each row execute function gh_private.synthetic_fail();",
  );
  await actor(agent);
  await test("injected CRM failure rolls back research and request registration", async () => {
    await assert.rejects(
      prep(id(1), req(11), revision, "https://example.invalid/failure", "Synthetic rollback", "FAIL_INJECTED"),
      (e) => e.code === "23514",
    );
    await owner();
    assert.equal(Number(await scalar("select count(*) from public.prospect_research where actor_id=$1", [agent])), 1);
    assert.equal(
      Number(await scalar("select count(*) from gh_private.agent_preparation_requests where request_id=$1", [req(11)])),
      0,
    );
    assert.equal(
      await scalar("select next_action from public.crm_companies where id=$1", [id(1)]),
      "Prepare internal assessment",
    );
    await db.exec("drop trigger zz_agent_failure on public.crm_companies;drop function gh_private.synthetic_fail();");
    await actor(agent);
    assert.ok(
      (
        await prep(
          id(1),
          req(11),
          revision,
          "https://example.invalid/failure",
          "Synthetic rollback",
          "Recovered internal preparation",
        )
      ).research_id,
    );
  });
  if (pg17) {
    await test("concurrent identical requests persist exactly one research row", async () => {
      const clients = [0, 1].map(
        () =>
          new pg.Client({
            host: "127.0.0.1",
            port: localPort,
            user: "postgres",
            database: "gh_agent_fixture",
            password: "",
            ssl: false,
            statement_timeout: 8000,
            connectionTimeoutMillis: 5000,
          }),
      );
      try {
        await Promise.all(
          clients.map(async (client) => {
            await client.connect();
            await client.query(
              "select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
              [agent, JSON.stringify({ is_anonymous: false })],
            );
            await client.query("set role authenticated");
          }),
        );
        const sql = "select * from public.gh_agent_prepare($1,$2,$3,$4,$5,$6,$7)";
        const args = [
          org,
          id(1),
          req(51),
          revision,
          "https://example.invalid/race",
          "Concurrent synthetic evidence",
          "Internal preparation",
        ];
        const results = await Promise.all(clients.map((c) => c.query(sql, args)));
        assert.equal(results[0].rows[0].research_id, results[1].rows[0].research_id);
        await owner();
        assert.equal(
          Number(
            await scalar(
              "select count(*) from public.prospect_research where actor_id=$1 and finding='Concurrent synthetic evidence'",
              [agent],
            ),
          ),
          1,
        );
        assert.equal(
          Number(
            await scalar("select count(*) from gh_private.agent_preparation_requests where request_id=$1", [req(51)]),
          ),
          1,
        );
        const conflict = await Promise.allSettled(
          clients.map((c, i) =>
            c.query(sql, [
              org,
              id(1),
              req(52),
              revision,
              "https://example.invalid/race",
              "Different payload " + i,
              "Internal preparation",
            ]),
          ),
        );
        assert.equal(conflict.filter((r) => r.status === "fulfilled").length, 1);
        const rejected = conflict.find((r) => r.status === "rejected");
        assert.equal(rejected.reason.code, "23505");
      } finally {
        await Promise.all(clients.map((c) => c.end()));
      }
    });
  }
  await actor(manager, "postgres");
  await q(
    "insert into public.suppression_list(organization_id,company_id,actor_id,reason) values($1,$2,$3,'Synthetic opt-out')",
    [org, id(2), manager],
  );
  await actor(agent);
  await test("new opt-out removes own prospect from queue and denies write", async () => {
    assert.deepEqual(
      (await queue()).map((x) => x.company_id),
      [id(1)],
    );
    await assert.rejects(prep(id(2), req(12), 1), (e) => e.code === "42501");
  });
  await actor(manager, "postgres");
  await test("unresolved same-name suppression matches without linked company ID", async () => {
    await q(
      "insert into public.crm_intake_records(organization_id,source_name,source_version,source_row,source_kind,name,review_status,raw_record) values($1,'synthetic','1',1,'suppression','Synthetic Company 1','HOLD','{}')",
      [org],
    );
    await actor(agent);
    assert.equal((await queue()).length, 0);
    await assert.rejects(prep(id(1), req(17), revision), (e) => e.code === "42501");
    await owner();
    await q("delete from public.crm_intake_records where organization_id=$1 and source_name='synthetic'", [org]);
  });
  await owner();
  await test("unresolved raw contact-denial source blocks agent even if CRM score stays OK", async () => {
    await q(
      "insert into public.crm_intake_records(organization_id,source_name,source_version,source_row,source_kind,name,review_status,raw_record) values($1,'synthetic-denial','1',1,'prospect','Synthetic Company 1','HOLD','{\"contact_permission\":\"EI\"}')",
      [org],
    );
    await actor(agent);
    assert.equal((await queue()).length, 0);
    await assert.rejects(prep(id(1), req(41), revision), (e) => e.code === "42501");
    await owner();
    await q("delete from public.crm_intake_records where organization_id=$1 and source_name='synthetic-denial'", [org]);
  });
  await owner();
  await q("update gh_private.agent_mandates set write_enabled=false where agent_id=$1", [agent]);
  await actor(agent);
  await test("read-only mandate allows queue but rejects preparation", async () => {
    assert.equal((await queue()).length, 1);
    await assert.rejects(prep(id(1), req(13), revision), (e) => e.code === "42501");
  });
  await owner();
  await q(
    "update gh_private.agent_mandates set write_enabled=true,starts_at=now()-interval '3 days',expires_at=now()-interval '1 day' where agent_id=$1",
    [agent],
  );
  await actor(agent);
  await test("expired mandate fails closed", async () => {
    await denied("select * from public.gh_agent_queue($1,20)", [org]);
    await assert.rejects(prep(id(1), req(14), revision), (e) => e.code === "42501");
  });
  await owner();
  await q(
    "update gh_private.agent_mandates set starts_at=now()-interval '1 hour',expires_at=now()+interval '13 days',enabled=false where agent_id=$1",
    [agent],
  );
  await actor(agent);
  await test("revoked mandate fails closed", () => denied("select * from public.gh_agent_queue($1,20)", [org]));
  await owner();
  await q("update gh_private.agent_mandates set enabled=true where agent_id=$1", [agent]);
  await q("update public.memberships set status='suspended' where organization_id=$1 and profile_id=$2", [org, agent]);
  await actor(agent);
  await test("suspended membership fails closed", () => denied("select * from public.gh_agent_queue($1,20)", [org]));
  await owner();
  await q("update public.memberships set status='active' where organization_id=$1 and profile_id=$2", [org, agent]);
  await owner();
  await test("mandate longer than 14 days is rejected", () =>
    denied(
      "update gh_private.agent_mandates set expires_at=starts_at+interval '15 days' where agent_id=$1",
      [agent],
      "23514",
    ));
  await q("update public.memberships set status='suspended' where organization_id=$1 and profile_id=$2", [
    org,
    manager,
  ]);
  await actor(agent);
  await test("suspended approving manager fails closed", () =>
    denied("select * from public.gh_agent_queue($1,20)", [org]));
  await owner();
  await q("update public.memberships set status='active' where organization_id=$1 and profile_id=$2", [org, manager]);
  await q("update public.organizations set active=false where id=$1", [org]);
  await actor(agent);
  await test("deactivated tenant fails closed", () => denied("select * from public.gh_agent_queue($1,20)", [org]));
  await owner();
  await q("update public.organizations set active=true where id=$1", [org]);
  await q("insert into public.memberships(organization_id,profile_id) values($1,$2)", [other, agent]);
  await actor(agent);
  await test("unexpected second membership fails closed", () =>
    denied("select * from public.gh_agent_queue($1,20)", [org]));
  await owner();
  await q("delete from public.memberships where organization_id=$1 and profile_id=$2", [other, agent]);
  await actor(disabled);
  await test("agent whose personal mandate is disabled cannot use RPC", () =>
    denied("select * from public.gh_agent_queue($1,20)", [org]));
  await actor(seller);
  await test("normal salesperson is not an agent, existing sales permission retained", async () => {
    await denied("select * from public.gh_agent_queue($1,20)", [org]);
    assert.equal(await scalar("select public.gh_has_permission($1,'sales.read')", [org]), true);
  });
  await actor(agent, "authenticated", true);
  await test("anonymous auth claim fails closed", () => denied("select * from public.gh_agent_queue($1,20)", [org]));
  await actor(null, "anon");
  await test("anonymous API role has no execute grant", () =>
    denied("select * from public.gh_agent_queue($1,20)", [org]));
  await actor(null, "service_role");
  await test("service_role explicitly not granted agent RPC", () =>
    denied("select * from public.gh_agent_queue($1,20)", [org]));
  await actor(manager);
  cat2 = await scalar("select public.gh_commercial_catalog($1,$2,3,$3,$4::jsonb)", [
    org,
    "GROWTH_PILOT",
    "Synthetic superseding terms",
    products,
  ]);
  await q("select public.gh_commercial_release($1,$2)", [org, cat2]);
  await actor(agent);
  await test("superseding catalog blocks old mandate, no stale-price write", async () => {
    await denied("select * from public.gh_agent_catalog($1)", [org]);
    await assert.rejects(prep(id(1), req(15), revision), (e) => e.code === "42501");
  });
  console.log("RESULT " + pass + " passed, " + fail + " failed; synthetic-only; remote connections 0");
  if (fail > 0) process.exitCode = 1;
} catch (e) {
  console.error("FATAL", e.message, e.code, e.detail, e.where);
  process.exitCode = 1;
} finally {
  await db.close();
}
