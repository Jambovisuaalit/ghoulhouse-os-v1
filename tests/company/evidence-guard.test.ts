import { NextRequest } from "next/server";

import { POST as evidencePost } from "../../src/app/workspace/commercial/evidence/save/route";
import { previewLine } from "../../src/lib/commercial/calculation";
import { requestClient } from "../../src/lib/supabase/core";
import { startAuthFixture } from "../auth/fixture";
import { companyDatabase } from "./database";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

async function setup(order: "chronological" | "production-first" = "chronological", growthMode?: "bundle" | "monthly") {
  const f = await companyDatabase(order);
  const authFixture = await startAuthFixture(f.handler);
  try {
    const account = await fetch(`${authFixture.url}/_fixture`).then((r) => r.json());
    const org = account.orgA as string,
      foreign = account.orgB as string,
      seller = account.userId as string,
      reviewer = randomUUID(),
      outsider = randomUUID();
    await f.handler({
      url: new URL("http://127.0.0.1/rest/v1/rpc/gh_has_permission"),
      method: "POST",
      body: { p_org: org, p_permission: "sales.read" },
      accept: "",
      userId: seller,
      orgA: org,
      orgB: foreign,
    });
    for (const [user, tenant] of [
      [reviewer, org],
      [outsider, foreign],
    ]) {
      await f.db.query("insert into auth.users(id,email) values($1,$2)", [user, `${user}@example.invalid`]);
      await f.db.query("insert into public.profiles(id,display_name) values($1,'Synthetic')", [user]);
      await f.db.query("insert into public.memberships(organization_id,profile_id) values($1,$2)", [tenant, user]);
      for (const role of ["sales", "management"])
        await f.db.query("insert into public.membership_roles values($1,$2,$3,now())", [tenant, user, role]);
    }
    for (const role of ["management", "production"])
      await f.db.query("insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,$3)", [
        org,
        seller,
        role,
      ]);
    const call = <T>(sql: string, args: unknown[] = [], actor: string = seller) =>
      f.db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
        await tx.exec(`select set_config('request.jwt.claims','{"is_anonymous":false}',true)`);
        return tx.query<T>(sql, args);
      });
    await f.db.query("select set_config('request.jwt.claim.sub',$1,false)", [seller]);
    const company = (
      await f.db.query<{ id: string }>(
        "insert into public.crm_companies(organization_id,business_id,name,assigned_to,industry,uusimaa,employees,projects_over_3000,decision_maker_verified,status,status_evidence,customer_check,contact_check,marketing_check) values($1,'1234567-1','Synthetic',$2,'remodeling',true,4,true,true,'OK','Synthetic','clear','clear','clear') returning id",
        [org, seller],
      )
    ).rows[0].id;
    const contact = (
      await call<{ id: string }>(
        "insert into public.crm_contacts(organization_id,company_id,name,email) values($1,$2,'Synthetic buyer','buyer@example.invalid') returning id",
        [org, company],
      )
    ).rows[0].id;
    const prospect = (
      await call<{ id: string }>(
        "insert into public.prospects(organization_id,company_id) values($1,$2) returning id",
        [org, company],
      )
    ).rows[0].id;
    await call(
      "insert into public.prospect_research(organization_id,prospect_id,source_url,finding) values($1,$2,'https://example.invalid','Synthetic')",
      [org, prospect],
    );
    await call(
      "insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note) select organization_id,prospect_id,id,c,'confirmed','Synthetic' from public.prospect_research cross join unnest(array['industry','region','employee_count','project_value','decision_maker']) c where prospect_id=$1",
      [prospect],
    );
    await call(
      "insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) values($1,$2,'OK','Synthetic')",
      [org, prospect],
      reviewer,
    );
    const initial = (
      await call<{ id: string }>("select id from public.sales_pipeline_stages where organization_id=$1", [org])
    ).rows[0].id;
    const proposal = (
      await f.db.query<{ id: string }>(
        "insert into public.sales_pipeline_stages(organization_id,code,label,position) values($1,'proposal','PROPOSAL',2) returning id",
        [org],
      )
    ).rows[0].id;
    const won = (
      await f.db.query<{ id: string }>(
        "insert into public.sales_pipeline_stages(organization_id,code,label,position,outcome) values($1,'won','WON',3,'won') returning id",
        [org],
      )
    ).rows[0].id;
    for (const [a, b] of [
      [initial, proposal],
      [initial, won],
      [proposal, won],
    ])
      await f.db.query("insert into public.sales_stage_transitions values($1,$2,$3)", [org, a, b]);
    const opp = (
      await call<{ id: string }>(
        "insert into public.sales_opportunities(organization_id,company_id,prospect_id,stage_id,title,next_action) values($1,$2,$3,$4,'Synthetic','Next step') returning id",
        [org, company, prospect, initial],
      )
    ).rows[0].id;
    const catalog = (
      await call<{ id: string }>(
        "select public.gh_commercial_catalog($1,$3,1,'Synthetic period and terms',$2::jsonb) as id",
        [
          org,
          JSON.stringify([
            {
              code: growthMode ? { bundle: "GROWTH_PILOT_3KK", monthly: "GROWTH_PILOT_MONTHLY" }[growthMode] : "SYN",
              name: growthMode ? "Growth Pilot" : "Synthetic service",
              description: "Synthetic scope",
              unit: growthMode === "bundle" ? "3 kk pilotti" : "month",
              net_unit_cents: growthMode === "bundle" ? 225000 : 75000,
              tax_basis_points: 2550,
            },
          ]),
          growthMode ? "GROWTH_PILOT" : "synthetic",
        ],
      )
    ).rows[0].id;
    await call("select public.gh_commercial_release($1,$2)", [org, catalog]);
    const product = (
      await call<{ id: string }>("select id from public.commercial_products where catalog_id=$1", [catalog])
    ).rows[0].id;
    const makeOffer = async (previous: string | null = null) =>
      (
        await call<{ id: string }>("select public.gh_commercial_offer($1,$2,$3,'Synthetic',$4::jsonb,$5,$6) as id", [
          org,
          opp,
          catalog,
          JSON.stringify([{ product_id: product, quantity: growthMode ? { bundle: 1, monthly: 4 }[growthMode] : 3 }]),
          previous,
          randomUUID(),
        ])
      ).rows[0].id;
    const offer = await makeOffer();
    const approve = (id: string = offer) =>
      call("select public.gh_commercial_approve($1,$2,'Synthetic independent review')", [org, id], reviewer);
    const discovery = () =>
      call("select public.gh_sales_record($1,$2,'discovery',$3::jsonb)", [
        org,
        opp,
        JSON.stringify({
          current_state: "Synthetic",
          need: "Synthetic",
          budget: "Synthetic",
          decision_maker: "Synthetic",
          timeline: "Synthetic",
        }),
      ]);
    const source = async (purpose = "delivery", offerId = offer, overrides: Record<string, unknown> = {}) => {
      const row: Record<string, unknown> = {
        organization_id: org,
        company_id: company,
        opportunity_id: opp,
        offer_id: offerId,
        offer_version: offerId === offer ? 1 : 2,
        contact_id: contact,
        purpose,
        evidence_type: (
          {
            delivery: "delivery_receipt",
            customer_acceptance: "written_acceptance",
            contract_effective: "effective_contract",
            prepayment_check: "payment_condition_check",
          } as Record<string, string>
        )[purpose],
        approver_name: "Synthetic buyer",
        approver_position: "Synthetic decision maker",
        occurred_at: new Date().toISOString(),
        source_ref: `synthetic-operator-reviewed-${randomUUID()}`,
        content_sha256: "a".repeat(64),
        inspected_by: seller,
        expires_at: new Date(Date.now() + 86400000).toISOString(),
        service_scope: "Synthetic scope",
        contract_months: 3,
        ...overrides,
      };
      // Operator-only fixture insertion represents separately inspected source.
      // NOT a browser/API attestation and NOT proof of real document authenticity.
      const keys = Object.keys(row);
      return (
        await f.db.query<{ id: string }>(
          `insert into public.commercial_evidence_sources(${keys.join(",")}) values(${keys.map((_, i) => `$${i + 1}`).join(",")}) returning id`,
          keys.map((k) => row[k]),
        )
      ).rows[0].id;
    };
    const verify = (id: string, actor: string = reviewer) =>
      call(
        "select public.gh_commercial_evidence_event($1,$2,'verified','Synthetic independent source verification')",
        [org, id],
        actor,
      );
    const revoke = (id: string) =>
      call("select public.gh_commercial_evidence_event($1,$2,'revoked','Synthetic revocation')", [org, id], reviewer);
    const move = (id: string) =>
      call("update public.sales_opportunities set stage_id=$1 where organization_id=$2 and id=$3", [id, org, opp]);
    const gate = async (phase: string) =>
      (await call<{ ready: boolean }>("select public.gh_commercial_gate($1,$2,$3) as ready", [org, opp, phase])).rows[0]
        .ready;
    return {
      ...f,
      authFixture,
      close: async () => {
        await authFixture.stop();
        await f.close();
      },
      org,
      foreign,
      seller,
      reviewer,
      outsider,
      company,
      contact,
      prospect,
      initial,
      proposal,
      won,
      opp,
      offer,
      catalog,
      source,
      verify,
      revoke,
      move,
      gate,
      approve,
      discovery,
      call,
      makeOffer,
    };
  } catch (error) {
    await authFixture.stop();
    await f.close();
    throw error;
  }
}
const denied = (e: unknown) => ["23514", "42501"].includes((e as { code: string }).code);

test("01/02/07/08: direct SQL and handler deny WON without client evidence; internal approval not enough", async () => {
  const f = await setup();
  try {
    await assert.rejects(f.move(f.won), denied);
    await assert.rejects(f.move(f.proposal), denied);
    await assert.rejects(
      f.call(
        "insert into public.sales_opportunities(organization_id,company_id,prospect_id,stage_id,title,next_action) values($1,$2,$3,$4,'Forged direct WON','Bypass')",
        [f.org, f.company, f.prospect, f.won],
      ),
      denied,
    );

    await f.approve();
    await f.discovery();
    assert.equal(await f.gate("won"), false);
    process.env.GH_OS_AUTH_ENABLED = "true";
    process.env.GH_OS_APP_ORIGIN = "http://127.0.0.1:3100";
    process.env.NEXT_PUBLIC_SUPABASE_URL = f.authFixture.url;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = f.authFixture.key;
    const account = await fetch(`${f.authFixture.url}/_fixture`).then((r) => r.json());
    const jar = new Map<string, string>();
    const sdk = requestClient({
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (updates) => {
        for (const c of updates) jar.set(c.name, c.value);
      },
    });
    assert.equal((await sdk.auth.signInWithPassword({ email: account.email, password: account.password })).error, null);
    assert.equal(
      (
        await sdk
          .from("sales_opportunities")
          .update({ stage_id: f.won })
          .eq("organization_id", f.org)
          .eq("id", f.opp)
          .select("id")
          .single()
      ).error?.code,
      "23514",
    );

    await assert.rejects(f.move(f.won), denied);
    await assert.rejects(f.move(f.proposal), denied);
    await assert.rejects(
      f.call("insert into public.commercial_evidence_sources(organization_id) values($1)", [f.org]),
      denied,
    );
    const old = process.env.GH_OS_AUTH_ENABLED;
    process.env.GH_OS_AUTH_ENABLED = "true";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:9999";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = `sb_publishable_${randomUUID().replaceAll("-", "")}`;
    process.env.GH_OS_APP_ORIGIN = "http://127.0.0.1:3100";
    try {
      assert.equal(
        (
          await evidencePost(
            new NextRequest("http://127.0.0.1:3100/workspace/commercial/evidence/save", {
              method: "POST",
              headers: { origin: "https://foreign.invalid", "content-type": "application/x-www-form-urlencoded" },
              body: "action=verify",
            }),
          )
        ).status,
        403,
      );
    } finally {
      process.env.GH_OS_AUTH_ENABLED = old;
    }
  } finally {
    await f.close();
  }
});
test("PROPOSAL requires separately inspected delivery, authorized verification, discovery, released exact version", async () => {
  const f = await setup();
  try {
    await f.approve();
    const d = await f.source();
    await f.verify(d);
    assert.equal(await f.gate("proposal"), false);
    await f.discovery();
    assert.equal(await f.gate("proposal"), true);
    await f.move(f.proposal);
    assert.equal(await f.gate("won"), false);
    assert.equal((await f.call("select id from public.commercial_handoffs")).rows.length, 0);
  } finally {
    await f.close();
  }
});
test("03: acceptance bound to superseded offer cannot authorize newer offer version", async () => {
  const f = await setup();
  try {
    await f.approve();
    await f.discovery();
    const d = await f.source();
    await f.verify(d);
    const a = await f.source("customer_acceptance");
    await f.verify(a);
    assert.equal(await f.gate("won"), true);
    const v2 = await f.makeOffer(f.offer);
    await f.approve(v2);
    assert.equal(await f.gate("won"), false);
    await assert.rejects(f.move(f.won), denied);
    const d2 = await f.source("delivery", v2);
    await f.verify(d2);
    assert.equal(await f.gate("proposal"), true);
    assert.equal(await f.gate("won"), false);
    await assert.rejects(f.source("customer_acceptance", v2, { offer_version: 1 }), denied);
  } finally {
    await f.close();
  }
});
test("04/06: foreign source/verifier and arbitrary direct API event inserts denied", async () => {
  const f = await setup();
  try {
    const d = await f.source();
    await assert.rejects(f.verify(d, f.outsider), denied);
    await assert.rejects(f.verify(d, f.seller), denied);
    assert.equal((await f.call("select id from public.commercial_evidence_sources", [], f.outsider)).rows.length, 0);
    await assert.rejects(
      f.call(
        "insert into public.commercial_evidence_events(organization_id,source_id,event,reason) values($1,$2,'verified','forged')",
        [f.org, d],
      ),
      denied,
    );
    await assert.rejects(f.source("customer_acceptance", f.offer, { organization_id: f.foreign }), denied);
  } finally {
    await f.close();
  }
});
test("05/09: revoked evidence invalidates gate, source/approval/offer history cannot be rewritten", async () => {
  const f = await setup();
  try {
    await f.approve();
    await f.discovery();
    const d = await f.source();
    await f.verify(d);
    const a = await f.source("customer_acceptance");
    await f.verify(a);
    assert.equal(await f.gate("won"), true);
    await f.revoke(a);
    assert.equal(await f.gate("won"), false);
    await assert.rejects(f.move(f.won), denied);
    await assert.rejects(f.verify(a), denied);
    await assert.rejects(f.call("update public.commercial_offers set title='forged' where id=$1", [f.offer]), denied);
    await assert.rejects(f.call("delete from public.commercial_evidence_events"), denied);
    await assert.rejects(
      f.db.query("update public.commercial_evidence_sources set approver_name='rewrite' where id=$1", [a]),
      denied,
    );
  } finally {
    await f.close();
  }
});
test("expired, future, mismatching contact or unapproved other-kind sources never open gates", async () => {
  const f = await setup();
  try {
    await assert.rejects(f.source("delivery", f.offer, { occurred_at: "2099-01-01T00:00:00Z" }), denied);
    await assert.rejects(f.source("delivery", f.offer, { contact_id: randomUUID() }));
    await assert.rejects(f.source("customer_acceptance", f.offer, { evidence_type: "other_authorized" }), denied);
    await assert.rejects(f.source("delivery", f.offer, { commercial_variations: true }), denied);
    await f.approve();
    await f.discovery();
    const expiring = await f.source("delivery", f.offer, { expires_at: new Date(Date.now() + 2000).toISOString() });
    await f.verify(expiring);
    assert.equal(await f.gate("proposal"), true);
    await new Promise((resolve) => setTimeout(resolve, 2100));
    assert.equal(await f.gate("proposal"), false);
    await assert.rejects(f.verify(expiring), denied);
    const d = await f.source();
    await f.verify(d);
    await f.approve();
    await f.discovery();
    await f.db.query(
      "delete from public.membership_roles where organization_id=$1 and profile_id=$2 and role_code='management'",
      [f.org, f.reviewer],
    );
    assert.equal(await f.gate("proposal"), false);
  } finally {
    await f.close();
  }
});
test("10/11/12: evidenced WON handoff is idempotent and not billing/payment/revenue or auto-start", async () => {
  const f = await setup();
  try {
    await f.approve();
    await f.discovery();
    const d = await f.source();
    await f.verify(d);
    const a = await f.source("customer_acceptance");
    await f.verify(a);
    const contract = (
      await f.call<{ id: string }>("select public.gh_commercial_contract($1,$2) as id", [f.org, f.offer], f.reviewer)
    ).rows[0].id;
    await f.move(f.proposal);
    await f.move(f.won);
    const start = new Date(Date.now() + 86400000).toISOString();
    const e = await f.source("contract_effective", f.offer, { contract_draft_id: contract, service_start_at: start });
    await f.verify(e);
    const p = await f.source("prepayment_check", f.offer, {
      contract_draft_id: contract,
      condition_result: "not_required",
    });
    await f.verify(p);
    const args = [f.org, f.opp, a, e, p, contract, start, f.seller];
    const handoff = () =>
      f.call<{ id: string }>("select public.gh_commercial_handoff($1,$2,$3,$4,$5,$6,$7,$8) as id", args, f.reviewer);
    await assert.rejects(
      f.call(
        "select public.gh_commercial_handoff($1,$2,$3,$4,$5,$6,$7,$8)",
        [...args.slice(0, 6), new Date(Date.now() + 172800000).toISOString(), f.seller],
        f.reviewer,
      ),
      denied,
    );
    await assert.rejects(
      f.call(
        "select public.gh_commercial_handoff($1,$2,$3,$4,$5,$6,$7,$8)",
        [...args.slice(0, 7), f.outsider],
        f.reviewer,
      ),
      denied,
    );
    const unpaid = await f.source("prepayment_check", f.offer, {
      contract_draft_id: contract,
      condition_result: "not_satisfied",
    });
    await f.verify(unpaid);
    await assert.rejects(
      f.call(
        "select public.gh_commercial_handoff($1,$2,$3,$4,$5,$6,$7,$8)",
        [f.org, f.opp, a, e, unpaid, contract, start, f.seller],
        f.reviewer,
      ),
      denied,
    );
    const first = await handoff(),
      next = await handoff();
    assert.equal(first.rows[0].id, next.rows[0].id);
    const rows = await f.call<{ state: string }>("select state from public.commercial_handoffs");
    assert.equal(rows.rows.length, 1);
    assert.equal(rows.rows[0].state, "prepared_not_started");
    await f.revoke(a);
    await assert.rejects(handoff(), denied);
    const line = previewLine(75000, 3, 2550);
    assert.equal(line.netCents, 225000);
    assert.equal(line.taxCents, 57375);
    assert.equal(line.netCents + line.taxCents, 282375);
    assert.equal(
      (await f.call("select id from public.company_events where resource='commercial_handoff'")).rows.length,
      1,
    );
  } finally {
    await f.close();
  }
});

test("source supersession and acceptance scope mismatch close gate until exact new proof is reviewed", async () => {
  const f = await setup();
  try {
    await f.approve();
    await f.discovery();
    const d = await f.source();
    await f.verify(d);
    const mismatched = await f.source("customer_acceptance", f.offer, { service_scope: "Different scope" });
    await f.verify(mismatched);
    assert.equal(await f.gate("won"), false);
    const a = await f.source("customer_acceptance");
    await f.verify(a);
    assert.equal(await f.gate("won"), true);
    await f.source("customer_acceptance", f.offer, { supersedes_id: a, service_scope: "Different scope" });
    assert.equal(await f.gate("won"), false);
    await assert.rejects(f.move(f.won), denied);
  } finally {
    await f.close();
  }
});

for (const order of ["chronological", "production-first"] as const) {
  test(`consolidation ${order}: active-price protection and source-bound WON remain independent`, async () => {
    const f = await setup(order);
    try {
      await f.approve();
      await f.discovery();
      await assert.rejects(f.move(f.proposal), denied);
      const v2 = (
        await f.call<{ id: string }>(
          "select public.gh_commercial_catalog($1,'synthetic',2,'Synthetic new price',$2::jsonb) as id",
          [
            f.org,
            JSON.stringify([
              { code: "SYN", name: "Synthetic new", unit: "month", net_unit_cents: 80000, tax_basis_points: 2550 },
            ]),
          ],
          f.reviewer,
        )
      ).rows[0].id;
      const before = (await f.db.query("select snapshot from public.commercial_offers where id=$1", [f.offer])).rows;
      await f.call("select public.gh_commercial_release($1,$2)", [f.org, v2], f.reviewer);
      await assert.rejects(
        f.call("select public.gh_commercial_release($1,$2)", [f.org, f.catalog], f.reviewer),
        denied,
      );
      await assert.rejects(f.makeOffer(f.offer), denied);
      await assert.rejects(
        f.call(
          "update gh_private.commercial_active_catalogs set catalog_id=$1 where organization_id=$2",
          [f.catalog, f.org],
          f.reviewer,
        ),
      );
      assert.deepEqual(
        (await f.db.query("select snapshot from public.commercial_offers where id=$1", [f.offer])).rows,
        before,
      );
      // Active-price changes never rewrite the existing delivered offer. Its own
      // independent evidence is still required; a new catalog is NOT acceptance.
      await assert.rejects(f.move(f.won), denied);
      const d = await f.source();
      await f.verify(d);
      await f.move(f.proposal);
      await assert.rejects(f.move(f.won), denied);
      const a = await f.source("customer_acceptance");
      await f.verify(a);
      await f.move(f.won);
      const contract = (
        await f.call<{ id: string }>("select public.gh_commercial_contract($1,$2) as id", [f.org, f.offer], f.reviewer)
      ).rows[0].id;
      assert.ok(contract);
      assert.deepEqual(
        (await f.db.query("select snapshot from public.commercial_contract_drafts where id=$1", [contract])).rows,
        before,
      );
      await f.revoke(a);
      assert.equal(await f.gate("won"), false);
      assert.equal(
        (
          await f.db.query<{ id: string }>(
            "select catalog_id as id from gh_private.commercial_active_catalogs where organization_id=$1 and code='synthetic'",
            [f.org],
          )
        ).rows[0].id,
        v2,
      );
    } finally {
      await f.close();
    }
  });
}

for (const mode of ["bundle", "monthly"] as const) {
  test(`Growth Pilot ${mode}: evidence must match the immutable catalog quantity`, async () => {
    const f = await setup("production-first", mode);
    try {
      await f.approve();
      await f.discovery();
      const months = mode === "bundle" ? 3 : 4;
      await assert.rejects(f.source("delivery", f.offer, { contract_months: 1 }), denied);
      await assert.rejects(f.source("delivery", f.offer, { contract_months: months + 1 }), denied);
      assert.equal(await f.gate("proposal"), false);
      const delivery = await f.source("delivery", f.offer, { contract_months: months });
      await f.verify(delivery);
      assert.equal(await f.gate("proposal"), true);
      await f.move(f.proposal);
      await assert.rejects(f.source("customer_acceptance", f.offer, { contract_months: months - 1 }), denied);
      assert.equal(await f.gate("won"), false);
      const acceptance = await f.source("customer_acceptance", f.offer, { contract_months: months });
      await f.verify(acceptance);
      assert.equal(await f.gate("won"), true);
      await f.move(f.won);
    } finally {
      await f.close();
    }
  });
}

test("existing offer and decision aliases cannot bypass the evidence gate", async () => {
  const f = await setup();
  try {
    const aliases = [];
    for (const [index, code] of ["offer", "decision"].entries()) {
      const id = (
        await f.db.query<{ id: string }>(
          "insert into public.sales_pipeline_stages(organization_id,code,label,position) values($1,$2,$2,$3) returning id",
          [f.org, code, 4 + index],
        )
      ).rows[0].id;
      await f.db.query("insert into public.sales_stage_transitions values($1,$2,$3)", [f.org, f.initial, id]);
      await f.db.query("insert into public.sales_stage_transitions values($1,$2,$3)", [f.org, id, f.initial]);
      aliases.push(id);
      await assert.rejects(f.move(id), denied);
    }
    await f.approve();
    await f.discovery();
    const delivery = await f.source();
    await f.verify(delivery);
    for (const id of aliases) {
      await f.move(id);
      await f.move(f.initial);
    }
  } finally {
    await f.close();
  }
});
