import { updateOpportunity } from "../../src/lib/crm/opportunity-transition";
import { requestClient } from "../../src/lib/supabase/core";
import { WorkspaceConflict } from "../../src/lib/workspace/context";
import { loadPipelineHistory } from "../../src/lib/workspace/pipeline-history";
import { startAuthFixture } from "../auth/fixture";
import { companyDatabase } from "./database";
import assert from "node:assert/strict";
import { test } from "node:test";

test("Kanban stage changes preserve database transition, owner, approval, optimistic version and atomic audit boundaries", async (t) => {
  const data = await companyDatabase();
  let race = false;
  const fixture = await startAuthFixture(async (request) => {
    if (race && request.method === "PATCH" && request.url.pathname === "/rest/v1/sales_opportunities") {
      race = false;
      await data.db.query(
        "update public.sales_opportunities set next_action='Intervening committed action' where organization_id=$1",
        [request.orgA],
      );
    }
    return data.handler(request);
  });
  try {
    process.env.GH_OS_AUTH_ENABLED = "true";
    process.env.GH_OS_APP_ORIGIN = "http://127.0.0.1:3100";
    process.env.NEXT_PUBLIC_SUPABASE_URL = fixture.url;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = fixture.key;
    const a = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
    const jar = new Map<string, string>();
    const client = requestClient({
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (updates) => {
        for (const c of updates) jar.set(c.name, c.value);
      },
    });
    assert.equal((await client.auth.signInWithPassword({ email: a.email, password: a.password })).error, null);
    await client.rpc("gh_has_permission", { p_org: a.orgA, p_permission: "sales.read" });
    const q = async (sql: string, args: unknown[] = []) => data.db.query(sql, args);
    await q("insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'management')", [
      a.orgA,
      a.userId,
    ]);
    await q("select set_config('request.jwt.claim.sub',$1,false)", [a.userId]);
    const c = (
      await data.db.query<{ id: string }>(
        `insert into public.crm_companies(organization_id,business_id,name,industry,uusimaa,employees,projects_over_3000,decision_maker_verified,status,status_evidence,assigned_to,customer_check,contact_check,marketing_check)
      values($1,'1234567-1','Synthetic Kanban company','remodeling',true,4,true,true,'OK','Synthetic checked',$2,'clear','clear','clear') returning id`,
        [a.orgA, a.userId],
      )
    ).rows[0].id;
    const p = (
      await data.db.query<{ id: string }>(
        "insert into public.prospects(organization_id,company_id) values($1,$2) returning id",
        [a.orgA, c],
      )
    ).rows[0].id;
    await q(
      "insert into public.prospect_research(organization_id,prospect_id,source_url,finding) values($1,$2,'https://example.invalid','Synthetic')",
      [a.orgA, p],
    );
    await q(
      "insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note) select r.organization_id,r.prospect_id,r.id,c,'confirmed','Synthetic' from public.prospect_research r cross join unnest(array['industry','region','employee_count','project_value','decision_maker']) c where r.prospect_id=$1",
      [p],
    );
    await q(
      "insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) values($1,$2,'OK','Synthetic')",
      [a.orgA, p],
    );
    const stages = (
      await data.db.query<{ id: string; code: string }>(
        "insert into public.sales_pipeline_stages(organization_id,code,label,position,active) values($1,'target','Testineuvottelu',2,true),($1,'unconfigured','No transition',3,true),($1,'inactive','Inactive',4,false) returning id,code",
        [a.orgA],
      )
    ).rows;
    const start = (
      await data.db.query<{ id: string }>(
        "select id from public.sales_pipeline_stages where organization_id=$1 and code='fixture'",
        [a.orgA],
      )
    ).rows[0].id;
    const target = stages.find((s) => s.code === "target")?.id;
    const forbidden = stages.find((s) => s.code === "unconfigured")?.id;
    const inactive = stages.find((s) => s.code === "inactive")?.id;
    assert.ok(target && forbidden && inactive);
    await q("insert into public.sales_stage_transitions values($1,$2,$3),($1,$3,$2)", [a.orgA, start, target]);
    const opp = (
      await data.db.query<{ id: string }>(
        "insert into public.sales_opportunities(organization_id,company_id,prospect_id,stage_id,title,next_action) values($1,$2,$3,$4,'Synthetic deal','Next call') returning id",
        [a.orgA, c, p, start],
      )
    ).rows[0].id;
    const snapshot = async () => {
      const r = await client
        .from("sales_opportunities")
        .select("id,stage_id,title,next_action,updated_at")
        .eq("organization_id", a.orgA)
        .eq("id", opp)
        .single();
      assert.equal(r.error, null);
      assert.ok(r.data);
      return r.data;
    };
    const events = async () =>
      (
        await data.db.query<{ id: string }>("select id from public.company_events where record_id=$1 order by id", [
          opp,
        ])
      ).rows;
    const form = (state: Awaited<ReturnType<typeof snapshot>>, stage: string) => ({
      opportunity_id: opp,
      prospect_id: p,
      title: state.title,
      next_action: "Prepare meeting",
      stage_id: stage,
      expected_stage_id: state.stage_id,
      expected_updated_at: state.updated_at,
    });
    const initial = await snapshot();
    await t.test(
      "legal update and stage history persist together; repeated stale request cannot overwrite the next action",
      async () => {
        const r = await updateOpportunity(client, a.orgA, a.userId, form(initial, target));
        assert.equal(r.error, null);
        assert.equal(r.data?.id, opp);
        const changed = await snapshot();
        assert.equal(changed.stage_id, target);
        assert.equal(changed.next_action, "Prepare meeting");
        const history = await loadPipelineHistory(client, a.orgA, [opp]);
        assert.equal(history.rows.filter((e) => e.before === start && e.after === target).length, 1);
        const before = await events();
        await assert.rejects(
          updateOpportunity(client, a.orgA, a.userId, { ...form(initial, target), next_action: "Stale overwrite" }),
        );
        assert.deepEqual(await events(), before);
        assert.deepEqual(await snapshot(), changed);
      },
    );
    await t.test(
      "unconfigured API and direct database stage changes and inactive stage are denied without audit side effects",
      async () => {
        const current = await snapshot();
        const before = await events();
        for (const stage of [forbidden, inactive])
          await assert.rejects(updateOpportunity(client, a.orgA, a.userId, form(current, stage)));
        const direct = await client
          .from("sales_opportunities")
          .update({ stage_id: forbidden })
          .eq("organization_id", a.orgA)
          .eq("id", opp)
          .select("id")
          .single();
        assert.equal(direct.error?.code, "23514");
        assert.deepEqual(await snapshot(), current);
        assert.deepEqual(await events(), before);
      },
    );
    await t.test("wrong tenant or subject, missing authority and empty next action cannot write", async () => {
      const current = await snapshot();
      const before = await events();
      await assert.rejects(updateOpportunity(client, a.orgB, a.userId, form(current, start)));
      await assert.rejects(updateOpportunity(client, a.orgA, a.orgB, form(current, start)));
      await assert.rejects(updateOpportunity(client, a.orgA, a.userId, { ...form(current, start), next_action: "  " }));
      await q("delete from public.membership_roles where organization_id=$1 and profile_id=$2 and role_code='sales'", [
        a.orgA,
        a.userId,
      ]);
      await assert.rejects(updateOpportunity(client, a.orgA, a.userId, form(current, start)));
      await q("insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'sales')", [
        a.orgA,
        a.userId,
      ]);
      assert.deepEqual(await snapshot(), current);
      assert.deepEqual(await events(), before);
    });
    await t.test("intervening commit between server read and patch cannot be overwritten", async () => {
      const current = await snapshot();
      race = true;
      await assert.rejects(updateOpportunity(client, a.orgA, a.userId, form(current, start)), WorkspaceConflict);
      const persisted = await snapshot();
      assert.equal(persisted.stage_id, target);
      assert.equal(persisted.next_action, "Intervening committed action");
      const history = await loadPipelineHistory(client, a.orgA, [opp]);
      assert.equal(history.rows.filter((e) => e.before === target && e.after === start).length, 0);
    });
    await t.test("audit write failure rolls back stage and next action", async () => {
      const current = await snapshot();
      const before = await events();
      await data.db.exec(`create function public.test_fail_kanban_audit() returns trigger language plpgsql as $$ begin raise exception 'Synthetic audit unavailable'; end $$;
        create trigger test_fail_kanban before insert on public.company_events for each row execute function public.test_fail_kanban_audit();`);
      const r = await updateOpportunity(client, a.orgA, a.userId, form(current, start));
      assert.ok(r.error);
      assert.deepEqual(await snapshot(), current);
      assert.deepEqual(await events(), before);
      await data.db.exec(
        "drop trigger test_fail_kanban on public.company_events;drop function public.test_fail_kanban_audit()",
      );
    });
    await t.test("opt-out removes eligibility and prevents even an otherwise allowed stage update", async () => {
      const current = await snapshot();
      const opt = await client
        .from("crm_contact_history")
        .insert({
          organization_id: a.orgA,
          company_id: c,
          kind: "opt_out",
          channel: "phone",
          note: "Synthetic suppression",
        })
        .select("id")
        .single();
      assert.equal(opt.error, null);
      const before = await events();
      const r = await updateOpportunity(client, a.orgA, a.userId, form(current, start));
      assert.equal(r.error?.code, "23514");
      assert.deepEqual(await snapshot(), current);
      assert.deepEqual(await events(), before);
    });
  } finally {
    await fixture.stop();
    await data.close();
  }
});
