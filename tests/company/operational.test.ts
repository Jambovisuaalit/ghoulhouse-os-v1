import { parseContactCsv } from "../../src/lib/crm/contact-import";
import { growthPilotDraft, proposedSalesProcess, prospectTransitions } from "../../src/lib/crm/operational";
import { companyDatabase } from "./database";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

async function fixture() {
  const store = await companyDatabase();
  const user = randomUUID(),
    org = randomUUID(),
    foreign = randomUUID(),
    other = randomUUID();
  await store.handler({
    url: new URL("http://127.0.0.1/rest/v1/rpc/gh_has_permission"),
    method: "POST",
    body: { p_org: org, p_permission: "sales.read" },
    accept: "",
    userId: user,
    orgA: org,
    orgB: foreign,
  });
  await store.db.query("insert into auth.users(id,email) values($1,'other@example.invalid')", [other]);
  await store.db.query("insert into public.profiles(id,display_name) values($1,'Other test user')", [other]);
  await store.db.query("insert into public.memberships(organization_id,profile_id) values($1,$2)", [foreign, other]);
  await store.db.query(
    "insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'sales')",
    [foreign, other],
  );
  await store.db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  const c = await store.db.query<{ id: string }>(
    "insert into public.crm_companies(organization_id,business_id,name) values($1,'1234567-1','Synthetic Company') returning id",
    [org],
  );
  const company = c.rows[0].id;
  const call = <T>(sql: string, args: unknown[] = [], actor = user) =>
    store.db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
      await tx.exec(`select set_config('request.jwt.claims','{"is_anonymous":false}',true)`);
      return tx.query<T>(sql, args);
    });
  const rows = [
    {
      business_id: " 12345671 ",
      name: "Synthetic Contact",
      title: "Buyer",
      email: " Test@EXAMPLE.INVALID ",
      phone: "+358 (40) 123-4567",
    },
  ];
  const preview = async (data = rows, request = randomUUID()) =>
    (
      await call<{ id: string }>("select public.gh_contact_import_preview($1,$2,'Synthetic import',$3::jsonb) as id", [
        org,
        request,
        JSON.stringify(data),
      ])
    ).rows[0].id;
  const commit = (id: string, actor = user) => call("select public.gh_contact_import_commit($1,$2)", [org, id], actor);
  return { ...store, user, other, org, foreign, company, call, rows, preview, commit };
}
function code(error: unknown) {
  return (error as { code?: string }).code;
}
test("contact CSV parser supports Finnish text, quotes and CRLF without guessing company identities", () => {
  const rows = parseContactCsv(
    'business_id;name;title;email;phone\r\n12345671;"Synteettinen; henkilö";"Ostaja";TEST@example.invalid;040 12345',
  );
  assert.equal(rows[0].business_id, "12345671");
  assert.equal(rows[0].name, "Synteettinen; henkilö");
  assert.equal(rows[0].email, "test@example.invalid");
  assert.throws(() => parseContactCsv("business_id;name;email\n12345671;Test;test@example.invalid"));
  assert.throws(() =>
    parseContactCsv("business_id;name;title;email;phone\n" + "12345671;Test;;test@example.invalid;\n".repeat(51)),
  );
});
test("dry run is non-importing; save, normalized company link and repeat are idempotent and audited", async () => {
  const f = await fixture();
  try {
    const request = randomUUID();
    const id = await f.preview(f.rows, request);
    assert.equal(await f.preview(f.rows, request), id);
    assert.equal((await f.db.query<{ n: number }>("select count(*)::int as n from public.crm_contacts")).rows[0].n, 0);
    await f.commit(id);
    await f.commit(id);
    const contact = await f.call<{ company_id: string; email: string; phone: string }>(
      "select company_id,email,phone from public.crm_contacts where organization_id=$1",
      [f.org],
    );
    assert.equal(contact.rows.length, 1);
    assert.equal(contact.rows[0].company_id, f.company);
    assert.equal(contact.rows[0].email, "test@example.invalid");
    assert.equal(contact.rows[0].phone, "+358401234567");
    assert.equal(
      (await f.call("select id from public.crm_contact_import_events where organization_id=$1", [f.org])).rows.length,
      2,
    );
    const next = await f.preview();
    await f.commit(next);
    assert.equal((await f.call("select id from public.crm_contacts")).rows.length, 1);
    assert.equal((await f.call("select id from public.company_events where resource='crm_contacts'")).rows.length, 1);
    assert.equal((await f.call("select id from public.crm_contactable_companies")).rows.length, 0);
  } finally {
    await f.close();
  }
});
test("invalid Y ID and absent company enter review atomically with zero partial writes", async () => {
  const f = await fixture();
  try {
    const id = await f.preview([
      ...f.rows,
      { ...f.rows[0], business_id: "2345678-0" },
      { ...f.rows[0], business_id: "bad" },
    ]);
    await f.commit(id);
    const result = await f.call<{ status: string; report: { state: string }[] }>(
      "select status,report from public.crm_contact_imports where id=$1",
      [id],
    );
    assert.equal(result.rows[0].status, "review");
    assert.ok(result.rows[0].report.some((r) => r.state === "INVALID_ID"));
    assert.ok(result.rows[0].report.some((r) => r.state === "COMPANY_NOT_FOUND"));
    assert.equal((await f.call("select id from public.crm_contacts")).rows.length, 0);
  } finally {
    await f.close();
  }
});
test("same identity across company links or contradictory email/phone never auto-merges", async () => {
  const f = await fixture();
  try {
    const id = await f.preview();
    await f.commit(id);
    const c = await f.db.query<{ id: string }>(
      "insert into public.crm_companies(organization_id,business_id,name) values($1,'2345678-0','Other Company') returning id",
      [f.org],
    );
    const id2 = await f.preview([{ ...f.rows[0], business_id: "2345678-0" }]);
    await f.commit(id2);
    assert.equal(
      (await f.call<{ status: string }>("select status from public.crm_contact_imports where id=$1", [id2])).rows[0]
        .status,
      "review",
    );
    assert.equal(
      (await f.call("select id from public.crm_contacts where company_id=$1", [c.rows[0].id])).rows.length,
      0,
    );
  } finally {
    await f.close();
  }
});
test("foreign actor cannot read, commit or forge batch or import audit", async () => {
  const f = await fixture();
  try {
    const id = await f.preview();
    assert.equal((await f.call("select id from public.crm_contact_imports where id=$1", [id], f.other)).rows.length, 0);
    await assert.rejects(f.commit(id, f.other), (e) => code(e) === "42501");
    await f.db.query("insert into public.memberships(organization_id,profile_id) values($1,$2)", [f.org, f.other]);
    await f.db.query(
      "insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'sales')",
      [f.org, f.other],
    );
    assert.equal((await f.call("select id from public.crm_contact_imports where id=$1", [id], f.other)).rows.length, 0);
    await assert.rejects(f.commit(id, f.other), (e) => code(e) === "42501");

    await assert.rejects(
      f.call("update public.crm_contact_imports set status='completed' where id=$1", [id]),
      (e) => code(e) === "42501",
    );
    await assert.rejects(f.call("delete from public.crm_contact_import_events"), (e) => code(e) === "42501");
    await assert.rejects(
      f.call(
        "select public.gh_contact_import_preview($1,$2,'foreign',$3::jsonb)",
        [randomUUID(), randomUUID(), JSON.stringify(f.rows)],
        f.other,
      ),
      (e) => code(e) === "42501",
    );
  } finally {
    await f.close();
  }
});
test("dry-run commit rechecks current data and preview request cannot be rebound", async () => {
  const f = await fixture();
  try {
    const request = randomUUID();
    const id = await f.preview(f.rows, request);
    await assert.rejects(f.preview([{ ...f.rows[0], name: "Another" }], request), (e) => code(e) === "23514");
    await f.db.query(
      "insert into public.crm_contacts(organization_id,company_id,name,email) values($1,$2,'Different owner','test@example.invalid')",
      [f.org, f.company],
    );
    await f.commit(id);
    assert.equal(
      (await f.call<{ status: string }>("select status from public.crm_contact_imports where id=$1", [id])).rows[0]
        .status,
      "review",
    );
    assert.equal((await f.call("select id from public.crm_contacts")).rows.length, 1);
  } finally {
    await f.close();
  }
});
test("bad contact identities and batch-internal conflicts require review, no fake contactability", async () => {
  const f = await fixture();
  try {
    for (const row of [
      { ...f.rows[0], email: "not-an-email" },
      { ...f.rows[0], email: "", phone: "" },
      { ...f.rows[0], phone: "call-me" },
    ]) {
      const id = await f.preview([row]);
      await f.commit(id);
      assert.equal(
        (await f.call<{ status: string }>("select status from public.crm_contact_imports where id=$1", [id])).rows[0]
          .status,
        "review",
      );
    }
    const id = await f.preview([f.rows[0], f.rows[0]]);
    await f.commit(id);
    assert.equal((await f.call("select id from public.crm_contacts")).rows.length, 0);
  } finally {
    await f.close();
  }
});
test("prospect sequential transitions, approval authority, current evidence and append-only audit", async () => {
  const f = await fixture();
  try {
    const p = await f.call<{ id: string }>(
      "insert into public.prospects(organization_id,company_id) values($1,$2) returning id",
      [f.org, f.company],
    );
    const id = p.rows[0].id;
    const stage = (value: string) => f.call("select public.gh_prospect_stage($1,$2,$3)", [f.org, id, value]);
    await assert.rejects(stage("APPROVED"), (e) => code(e) === "23514");
    await stage("RESEARCH");
    await stage("QUALIFICATION");
    await assert.rejects(stage("APPROVED"), (e) => code(e) === "42501");
    await f.db.query(
      "insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'management')",
      [f.org, f.user],
    );
    await assert.rejects(stage("APPROVED"), (e) => code(e) === "23514");
    await stage("RESEARCH");
    assert.equal((await f.call("select id from public.company_events where resource='prospect_stage'")).rows.length, 3);
    await assert.rejects(
      f.call("select public.gh_prospect_stage($1,$2,'QUALIFICATION')", [f.org, id], f.other),
      (e) => code(e) === "42501",
    );
  } finally {
    await f.close();
  }
});
test("process proposal and commercial draft never silently publish prices or conflate eligibility states", () => {
  assert.equal(proposedSalesProcess.length, 9);
  assert.equal(prospectTransitions.PROSPECT.includes("RESEARCH"), true);
  assert.equal(growthPilotDraft.monthlyNetCents * growthPilotDraft.minimumMonths, growthPilotDraft.minimumNetCents);
  assert.equal(growthPilotDraft.taxVerified, false);
  assert.equal(growthPilotDraft.releaseApproved, false);
});

test("pipeline proposal uses existing stage tables, refuses overwrite and always rolls back", async () => {
  const { readFile } = await import("node:fs/promises");
  const sql = await readFile("supabase/candidates/GH_OS_CRM_OPERATIONAL_V2_PIPELINE.sql", "utf8");
  assert.match(sql, /rollback;/);
  assert.match(sql, /Existing stage configuration needs explicit reconciliation/);
  const f = await fixture();
  try {
    await f.db.query("select set_config('gh_os.activation_org',$1,false)", [f.foreign]);
    await f.db.exec(sql);
    assert.equal(
      (await f.db.query("select id from public.sales_pipeline_stages where organization_id=$1", [f.foreign])).rows
        .length,
      0,
    );
    await f.db.query("select set_config('gh_os.activation_org',$1,false)", [f.org]);
    await assert.rejects(f.db.exec(sql));
    await f.db.exec("rollback");
  } finally {
    await f.close();
  }
});

async function eligible(f: Awaited<ReturnType<typeof fixture>>) {
  await f.db.query(
    "insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'management')",
    [f.org, f.user],
  );
  await f.db.query("select set_config('request.jwt.claim.sub',$1,false)", [f.user]);
  await f.db.query(
    "update public.crm_companies set assigned_to=$1,industry='remodeling',uusimaa=true,employees=4,projects_over_3000=true,decision_maker_verified=true,status='OK',status_evidence='Synthetic test evidence',customer_check='clear',contact_check='clear',marketing_check='clear' where id=$2",
    [f.user, f.company],
  );
  const p = await f.call<{ id: string }>(
    "insert into public.prospects(organization_id,company_id) values($1,$2) returning id",
    [f.org, f.company],
  );
  const prospect = p.rows[0].id;
  await f.call("select public.gh_prospect_stage($1,$2,'RESEARCH')", [f.org, prospect]);
  await f.call("select public.gh_prospect_stage($1,$2,'QUALIFICATION')", [f.org, prospect]);
  await f.call(
    "insert into public.prospect_research(organization_id,prospect_id,source_url,finding) values($1,$2,'https://example.invalid','Synthetic evidence')",
    [f.org, prospect],
  );
  await f.call(
    "insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note) select organization_id,prospect_id,id,c,'confirmed','Synthetic' from public.prospect_research cross join unnest(array['industry','region','employee_count','project_value','decision_maker']) c where prospect_id=$1",
    [prospect],
  );
  await f.call(
    "insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) values($1,$2,'OK','Synthetic authorized review')",
    [f.org, prospect],
  );
  await f.call("select public.gh_prospect_stage($1,$2,'APPROVED')", [f.org, prospect]);
  const stage = (
    await f.call<{ id: string }>("select id from public.sales_pipeline_stages where organization_id=$1", [f.org])
  ).rows[0].id;
  const opp = (
    await f.call<{ id: string }>(
      "insert into public.sales_opportunities(organization_id,company_id,prospect_id,stage_id,title,next_action) values($1,$2,$3,$4,'Synthetic opportunity','Review need') returning id",
      [f.org, f.company, prospect, stage],
    )
  ).rows[0].id;
  return { prospect, stage, opp };
}
test("discovery validates fields/eligibility, loss requires LOST stage and records cannot be rewritten", async () => {
  const f = await fixture();
  try {
    const { opp, stage } = await eligible(f);
    const payload = {
      current_state: "Synthetic",
      need: "Synthetic",
      budget: "Synthetic",
      decision_maker: "Synthetic",
      timeline: "Synthetic",
    };
    const record = (kind: string, p: unknown, actor = f.user) =>
      f.call("select public.gh_sales_record($1,$2,$3,$4::jsonb)", [f.org, opp, kind, JSON.stringify(p)], actor);
    await assert.rejects(record("discovery", { need: "missing fields" }), (e) => code(e) === "23514");
    await record("discovery", payload);
    await assert.rejects(record("discovery", payload, f.other), (e) => code(e) === "42501");
    await assert.rejects(record("loss", { reason: "budget", note: "Synthetic" }), (e) => code(e) === "23514");
    const lost = (
      await f.db.query<{ id: string }>(
        "insert into public.sales_pipeline_stages(organization_id,code,label,position,outcome) values($1,'lost','LOST',2,'lost') returning id",
        [f.org],
      )
    ).rows[0].id;
    await f.db.query("insert into public.sales_stage_transitions values($1,$2,$3)", [f.org, stage, lost]);
    await f.call("update public.sales_opportunities set stage_id=$1 where id=$2", [lost, opp]);
    await record("loss", { reason: "budget", note: "Synthetic" });
    await assert.rejects(record("loss", { reason: "invented", note: "Synthetic" }), (e) => code(e) === "23514");
    await assert.rejects(
      record("handoff_request", { contract_draft_id: randomUUID(), note: "Synthetic" }),
      (e) => code(e) === "23514",
    );
    await assert.rejects(f.call("delete from public.crm_sales_records"), (e) => code(e) === "42501");
    assert.equal((await f.call("select id from public.crm_sales_records")).rows.length, 2);
  } finally {
    await f.close();
  }
});
test("approved contract draft permits only pending, idempotent handoff of own WON deal, never customer activation", async () => {
  const f = await fixture();
  try {
    const { opp, stage } = await eligible(f);
    const cat = (
      await f.call<{ id: string }>(
        "select public.gh_commercial_catalog($1,'synthetic',1,'Synthetic test terms only',$2::jsonb) as id",
        [
          f.org,
          JSON.stringify([
            {
              code: "SYN",
              name: "Synthetic",
              description: "Synthetic",
              unit: "test",
              net_unit_cents: 101,
              tax_basis_points: 2550,
            },
          ]),
        ],
      )
    ).rows[0].id;
    await f.call("select public.gh_commercial_release($1,$2)", [f.org, cat]);
    const product = (
      await f.call<{ id: string }>("select id from public.commercial_products where catalog_id=$1", [cat])
    ).rows[0].id;
    const offer = (
      await f.call<{ id: string }>("select public.gh_commercial_offer($1,$2,$3,'Synthetic',$4::jsonb,null,$5) as id", [
        f.org,
        opp,
        cat,
        JSON.stringify([{ product_id: product, quantity: 3 }]),
        randomUUID(),
      ])
    ).rows[0].id;
    await f.db.query("insert into public.memberships(organization_id,profile_id) values($1,$2)", [f.org, f.other]);
    for (const role of ["sales", "management"])
      await f.db.query("insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,$3)", [
        f.org,
        f.other,
        role,
      ]);
    await f.call("select public.gh_commercial_approve($1,$2,'Synthetic independent review')", [f.org, offer], f.other);
    const draft = (
      await f.call<{ id: string }>("select public.gh_commercial_contract($1,$2) as id", [f.org, offer], f.other)
    ).rows[0].id;
    const won = (
      await f.db.query<{ id: string }>(
        "insert into public.sales_pipeline_stages(organization_id,code,label,position,outcome) values($1,'won','WON',2,'won') returning id",
        [f.org],
      )
    ).rows[0].id;
    await f.db.query("insert into public.sales_stage_transitions values($1,$2,$3)", [f.org, stage, won]);
    await f.call("update public.sales_opportunities set stage_id=$1 where id=$2", [won, opp]);
    const payload = JSON.stringify({ contract_draft_id: draft, note: "Synthetic pending handoff" });
    const first = await f.call<{ id: string }>(
      "select public.gh_sales_record($1,$2,'handoff_request',$3::jsonb) as id",
      [f.org, opp, payload],
    );
    const retry = await f.call<{ id: string }>(
      "select public.gh_sales_record($1,$2,'handoff_request',$3::jsonb) as id",
      [f.org, opp, payload],
    );
    assert.equal(first.rows[0].id, retry.rows[0].id);
    const rows = await f.call<{ payload: { state: string } }>(
      "select payload from public.crm_sales_records where kind='handoff_request'",
    );
    assert.equal(rows.rows.length, 1);
    assert.equal(rows.rows[0].payload.state, "pending_acceptance_verification");
  } finally {
    await f.close();
  }
});

test("activation preparation reports zero for absent records, never fabricates twenty prospects", async () => {
  const { prepareActivationQueue } = await import("../../src/lib/crm/activation-readiness");
  const result = prepareActivationQueue([], randomUUID(), new Date("2026-12-26T12:00:00Z"));
  assert.equal(result.ready, false);
  assert.equal(result.eligibleCount, 0);
  assert.deepEqual(result.selectedRows, []);
});

test("activation evidence requires explicit valid proofs, correct revision, scope, owner and approval", async () => {
  const { prepareActivationQueue } = await import("../../src/lib/crm/activation-readiness");
  const org = randomUUID(),
    reviewer = randomUUID();
  const now = new Date("2026-12-26T12:00:00Z");
  const proof = {
    sourceRef: "synthetic-local-evidence",
    checkedAt: "2026-12-26T10:00:00Z",
    validUntil: "2026-12-27T12:00:00Z",
    reviewerId: reviewer,
  };
  const record = {
    organizationId: org,
    companyId: randomUUID(),
    businessId: "1234567-1",
    industry: "remodeling",
    uusimaa: true,
    employees: 4,
    typicalProjectOver3000: true,
    decisionMakerIdentified: true,
    contactDetailsVerified: true,
    eligibility: "CLEAR",
    companyRevision: 3,
    approvalRevision: 3,
    approvalDecision: "APPROVED",
    ownerId: randomUUID(),
    ownerActive: true,
    ownerHasSalesPermission: true,
    approverActive: true,
    approverHasManagementPermission: true,
    proofs: {
      identity: proof,
      icp: proof,
      decisionMaker: proof,
      contacts: proof,
      history: proof,
      suppression: proof,
      approval: { ...proof, checkedAt: "2026-12-26T11:00:00Z" },
    },
  };
  assert.equal(prepareActivationQueue([record], org, now).eligibleCount, 1);
  const unique = Array.from({ length: 21 }, (_, index) => {
    let digits = 1000000 + index;
    while (true) {
      const str = String(digits);
      const rem = [7, 9, 10, 5, 8, 4, 2].reduce((sum, w, i) => sum + Number(str[i]) * w, 0) % 11;
      if (rem !== 1) return { ...record, companyId: randomUUID(), businessId: `${str}-${rem === 0 ? 0 : 11 - rem}` };
      digits += 100;
    }
  });
  assert.equal(prepareActivationQueue(unique.slice(0, 19), org, now).ready, false);
  const full = prepareActivationQueue(unique, org, now);
  assert.equal(full.ready, true);
  assert.equal(full.selectedRows.length, 20);
  assert.equal(full.eligibleCount, 21);
  assert.deepEqual(
    full.selectedRows,
    Array.from({ length: 20 }, (_, i) => i + 1),
  );
  assert.equal(JSON.stringify(full).includes("synthetic-local-evidence"), false);

  for (const change of [
    { organizationId: randomUUID() },
    { industry: "other" },
    { employees: 1 },
    { employees: 11 },
    { uusimaa: false },
    { eligibility: "HOLD" },
    { eligibility: "BLOCKED" },
    { ownerActive: false },
    { ownerHasSalesPermission: false },
    { approverHasManagementPermission: false },
    { approvalDecision: "UNKNOWN" },
    { approvalRevision: 2 },
    { contactDetailsVerified: false },
    { decisionMakerIdentified: false },
  ])
    assert.equal(prepareActivationQueue([{ ...record, ...change }], org, now).eligibleCount, 0);
  for (const key of Object.keys(record.proofs)) {
    const proofs = { ...record.proofs, [key]: { ...proof, validUntil: "2026-12-26T12:00:00Z" } };
    assert.equal(prepareActivationQueue([{ ...record, proofs }], org, now).eligibleCount, 0);
  }
  const future = { ...record, proofs: { ...record.proofs, history: { ...proof, checkedAt: "2026-12-26T11:30:00Z" } } };
  assert.ok(prepareActivationQueue([future], org, now).blockedRows[0].issues.includes("STALE_APPROVAL"));
  assert.equal(prepareActivationQueue([{ ...record, proofs: undefined }], org, now).eligibleCount, 0);
  const duplicates = prepareActivationQueue([record, { ...record, companyId: randomUUID() }], org, now);
  assert.equal(duplicates.eligibleCount, 0);
  assert.equal(duplicates.blockedRows.length, 2);
  assert.throws(() => prepareActivationQueue([], org, new Date("invalid")));
});
