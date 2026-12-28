import { NextRequest } from "next/server";

import { POST } from "../../src/app/workspace/crm/intake/save/route";
import { identityInput, intakeRow, intakeSnapshot } from "../../src/lib/crm/intake";
import { companyDatabase } from "./database";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

async function setup() {
  const store = await companyDatabase();
  const org = randomUUID(),
    other = randomUUID(),
    user = randomUUID(),
    stranger = randomUUID();
  for (const [tenant, actor] of [
    [org, user],
    [other, stranger],
  ]) {
    await store.db.query("insert into auth.users(id,email) values($1,$2)", [actor, actor + "@example.invalid"]);
    await store.db.query("insert into public.profiles(id,display_name) values($1,'Synthetic')", [actor]);
    await store.db.query("insert into public.organizations(id,name) values($1,'Synthetic')", [tenant]);
    await store.db.query("insert into public.memberships(organization_id,profile_id) values($1,$2)", [tenant, actor]);
    for (const role of ["sales", "management"])
      await store.db.query(
        "insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,$3)",
        [tenant, actor, role],
      );
  }
  let sourceRow = 0;
  const add = async (extra: Record<string, unknown> = {}) => {
    const row = {
      organization_id: org,
      source_name: "Synthetic private source",
      source_version: "v1",
      source_row: ++sourceRow,
      source_kind: "prospect",
      name: "Source-only synthetic",
      business_id: null,
      domain: "",
      review_status: "EPÄSELVÄ",
      raw_record: { private: "MUST NOT LEAK" },
      ...extra,
    };
    return (
      await store.db.query<{ id: string }>(
        `insert into public.crm_intake_records(${Object.keys(row).join(",")}) values(${Object.keys(row)
          .map((_, i) => "$" + (i + 1))
          .join(",")}) returning id`,
        Object.values(row),
      )
    ).rows[0].id;
  };
  const snapshot = async (id: string) =>
    intakeSnapshot(
      intakeRow.parse(
        (
          await store.db.query(
            "select id,source_kind,name,business_id,domain,review_status,linked_company_id,created_at::text as created_at,bucket from public.crm_intake_research where id=$1",
            [id],
          )
        ).rows[0],
      ),
    );
  const call = <T = Record<string, unknown>>(sql: string, params: unknown[] = [], actor = user) =>
    store.db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
      await tx.exec(`select set_config('request.jwt.claims','{"is_anonymous":false}',true)`);
      return tx.query<T>(sql, params);
    });
  const args = async (id: string) => [
    org,
    id,
    "2345678-0",
    "Verified Synthetic Oy",
    "private-document-123",
    "Original company identity and record reviewed",
    await snapshot(id),
    true,
  ];
  const link = (values: unknown[], actor = user) =>
    call("select public.gh_crm_intake_identity($1,$2,$3,$4,$5,$6,$7,$8) as id", values, actor);
  return { ...store, org, other, user, stranger, add, snapshot, call, args, link };
}
const denied = (e: unknown) => ["23514", "42501"].includes((e as { code: string }).code);
test("intake input requires original-source attestation and token-free document reference", () => {
  const common = {
    intake_id: randomUUID(),
    business_id: "23456780",
    official_name: "Verified Oy",
    source_ref: "private-doc-123",
    review_note: "Actual reviewed source",
    expected: JSON.stringify({
      name: "x",
      business_id: null,
      domain: "",
      review_status: "EPÄSELVÄ",
      linked_company_id: null,
    }),
    attested: "on",
  };
  assert.equal(identityInput.parse(common).business_id, "2345678-0");
  for (const patch of [
    { attested: "" },
    { source_ref: "https://example.invalid/?token=x" },
    { business_id: "2345678-1" },
    { review_note: "x" },
  ])
    assert.equal(identityInput.safeParse({ ...common, ...patch }).success, false);
});
test("research buckets include source blocks, unresolved identity, known ID, linked and blocked company; raw source remains private", async () => {
  const f = await setup();
  try {
    const missing = await f.add(),
      known = await f.add({ business_id: "2345678-0" }),
      blocked = await f.add({ source_kind: "suppression", review_status: "HOLD", name: "Unrelated blocked synthetic" });
    const rows = (await f.call("select * from public.crm_intake_research where organization_id=$1", [f.org])).rows;
    assert.equal(rows.find((r) => r.id === missing)?.bucket, "unidentified");
    assert.equal(rows.find((r) => r.id === known)?.bucket, "verify");
    assert.equal(rows.find((r) => r.id === blocked)?.bucket, "blocked");
    assert.ok(!JSON.stringify(rows).includes("MUST NOT LEAK"));
    await assert.rejects(f.call("select raw_record from public.crm_intake_records"), /permission/i);
    await f.link(await f.args(known));
    assert.equal(
      (await f.call("select bucket from public.crm_intake_research where id=$1", [known])).rows[0].bucket,
      "linked",
    );
    assert.equal((await f.call("select * from public.crm_intake_research", [], f.stranger)).rows.length, 0);
    const linked = (await f.call("select linked_company_id from public.crm_intake_research where id=$1", [known]))
      .rows[0].linked_company_id;
    await f.call(
      "insert into public.crm_contact_history(organization_id,company_id,kind,channel,note) values($1,$2,'opt_out','other','Synthetic actual opt-out')",
      [f.org, linked],
    );
    assert.equal(
      (await f.call("select bucket from public.crm_intake_research where id=$1", [known])).rows[0].bucket,
      "blocked",
    );
    await assert.rejects(f.link(await f.args(known)), denied);
  } finally {
    await f.close();
  }
});
test("atomic identity creation links canonical company, preserves noncontactable defaults and idempotent audit", async () => {
  const f = await setup();
  try {
    const id = await f.add(),
      args = await f.args(id);
    const first = (await f.link(args)).rows[0].id;
    assert.equal((await f.link(args)).rows[0].id, first);
    const c = (await f.call("select * from public.crm_companies where id=$1", [first])).rows[0];
    assert.equal(c.status, "EPÄSELVÄ");
    assert.equal(c.assigned_to, null);
    assert.equal(c.icp_score, 0);
    assert.equal(c.website_domain, "");
    assert.equal((await f.call("select public.gh_crm_ready($1,$2) as ready", [f.org, first])).rows[0].ready, false);
    assert.equal((await f.call("select * from public.crm_intake_identity_events")).rows.length, 1);
    assert.equal((await f.call("select * from public.company_events where resource='intake_identity'")).rows.length, 1);
    await assert.rejects(f.link([...args.slice(0, 3), "Other name", ...args.slice(4)]), denied);
    await assert.rejects(
      f.call("update public.crm_intake_identity_events set official_name=$1", ["Rewrite"]),
      /permission/i,
    );
    await assert.rejects(f.db.exec("delete from public.crm_intake_identity_events"), /append only/i);
  } finally {
    await f.close();
  }
});
test("existing company is reused by exact tenant/business ID without changing details; conflicts and stale rows rollback", async () => {
  const f = await setup();
  try {
    const a = await f.add(),
      first = (await f.link(await f.args(a))).rows[0].id;
    const b = await f.add();
    assert.equal((await f.link(await f.args(b))).rows[0].id, first);
    assert.equal((await f.call("select * from public.crm_companies")).rows.length, 1);
    const stale = await f.add(),
      args = await f.args(stale);
    await f.db.query("update public.crm_intake_records set name='Changed' where id=$1", [stale]);
    await assert.rejects(f.link(args), denied);
    const mismatch = await f.add({ business_id: "1234567-1" });
    await assert.rejects(f.link(await f.args(mismatch)), denied);
    const conflict = await f.add(),
      v = await f.args(conflict);
    v[3] = "Different official name";
    await assert.rejects(f.link(v), denied);
    assert.equal(
      (await f.call("select linked_company_id from public.crm_intake_records where id=$1", [conflict])).rows[0]
        .linked_company_id,
      null,
    );
    assert.equal((await f.call("select * from public.crm_companies")).rows.length, 1);
  } finally {
    await f.close();
  }
});
test("direct API grants, authority, active membership and organization are enforced below server; suppression blocks retry", async () => {
  const f = await setup();
  try {
    const id = await f.add(),
      args = await f.args(id);
    await assert.rejects(f.link(args, f.stranger), denied);
    await f.db.query(
      "delete from public.membership_roles where organization_id=$1 and profile_id=$2 and role_code='management'",
      [f.org, f.user],
    );
    await assert.rejects(f.link(args), denied);
    await f.db.query(
      "insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'management')",
      [f.org, f.user],
    );
    await assert.rejects(
      f.call("update public.crm_intake_records set linked_company_id=$1 where id=$2", [randomUUID(), id]),
      /permission/i,
    );
    await assert.rejects(f.link([...args.slice(0, 7), false]), denied);
    await f.link(args);
    await f.add({ source_kind: "suppression", business_id: "2345678-0", review_status: "ESTO" });
    await assert.rejects(f.link(args), denied);
    assert.equal(
      (await f.call("select bucket from public.crm_intake_research where id=$1", [id])).rows[0].bucket,
      "blocked",
    );
    const blocked = await f.add({ review_status: "ESTO" });
    await assert.rejects(f.link(await f.args(blocked)), denied);
    await f.db.query("update public.memberships set status='suspended' where organization_id=$1 and profile_id=$2", [
      f.org,
      f.user,
    ]);
    await assert.rejects(f.link(args), denied);
  } finally {
    await f.close();
  }
});
test("intake server mutation rejects cross-origin post before provider writes", async () => {
  process.env.GH_OS_AUTH_ENABLED = "true";
  process.env.GH_OS_APP_ORIGIN = "http://127.0.0.1:3100";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:9999";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_synthetic";
  const response = await POST(
    new NextRequest("http://127.0.0.1:3100/workspace/crm/intake/save", {
      method: "POST",
      headers: { origin: "https://example.invalid" },
      body: new URLSearchParams({ intake_id: randomUUID() }),
    }),
  );
  assert.equal(response.status, 403);
});
