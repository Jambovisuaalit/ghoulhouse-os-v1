import { loadPersonalQueue } from "../../src/lib/crm/personal-queue";
import { helsinkiDay } from "../../src/lib/dashboard/role-home";
import { requestClient } from "../../src/lib/supabase/core";
import { startAuthFixture } from "../auth/fixture";
import { companyDatabase } from "./database";
import assert from "node:assert/strict";
import { test } from "node:test";

function businessId(index: number) {
  const prefix = String(7100000 + index);
  const sum = [7, 9, 10, 5, 8, 4, 2].reduce((n, w, i) => n + w * Number(prefix[i]), 0) % 11;
  return sum === 1 ? null : `${prefix}-${sum === 0 ? 0 : 11 - sum}`;
}

test("personal verified queue uses actual SQL eligibility, user identity, priority, paging and sourced 100/20 targets", async (t) => {
  const store = await companyDatabase();
  let targetMode = "valid";
  let fault = "";
  const now = new Date();
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Helsinki",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const fixture = await startAuthFixture(async (req) => {
    if (req.url.pathname === "/rest/v1/sales_targets") {
      assert.equal(req.url.searchParams.get("assigned_to"), `eq.${req.userId}`);
      assert.equal(req.url.searchParams.get("organization_id"), `eq.${req.orgA}`);
      if (targetMode === "unavailable") return { status: 503, data: {} };
      if (targetMode === "empty") return { status: 200, data: [], count: 0 };
      const rows = [
        {
          organization_id: req.orgA,
          assigned_to: req.userId,
          metric_code: "verified_company_queue",
          target_value: "100.00",
          period_start: today,
          period_end: today,
        },
        {
          organization_id: req.orgA,
          assigned_to: req.userId,
          metric_code: "daily_contacted_companies",
          target_value: "20.00",
          period_start: today,
          period_end: today,
        },
      ];
      if (targetMode === "foreign") rows[0].assigned_to = req.orgB;
      if (targetMode === "overlap") rows.push({ ...rows[0] });
      if (targetMode === "invalid") rows[0].target_value = "-1";
      return { status: 200, data: rows, count: rows.length };
    }
    const result = await store.handler(req);
    if (result && req.url.pathname === "/rest/v1/crm_personal_sales_queue") {
      if (fault === "missing-count") return { ...result, count: undefined };
      if (req.method === "GET" && Array.isArray(result.data) && result.data.length) {
        if (fault === "foreign")
          return { ...result, data: [{ ...result.data[0], organization_id: req.orgB }, ...result.data.slice(1)] };
        if (fault === "contact-only")
          return { ...result, data: [{ ...result.data[0], icp_score: 60 }, ...result.data.slice(1)] };
        if (fault === "icp")
          return { ...result, data: [{ ...result.data[0], icp_score: 99 }, ...result.data.slice(1)] };
      }
    }
    return result;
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
      setAll: (rows) => {
        for (const r of rows) jar.set(r.name, r.value);
      },
    });
    assert.equal((await client.auth.signInWithPassword({ email: a.email, password: a.password })).error, null);
    await client.rpc("gh_has_permission", { p_org: a.orgA, p_permission: "sales.read" });
    await store.db.query(
      "insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'management')",
      [a.orgA, a.userId],
    );
    await store.db.query("select set_config('request.jwt.claim.sub',$1,false)", [a.userId]);
    const codes = Array.from({ length: 140 }, (_, i) => businessId(i))
      .filter((id): id is string => id !== null)
      .slice(0, 106);
    const ids: string[] = [];
    for (const [i, code] of codes.entries()) {
      const row = await store.db.query<{ id: string }>(
        `insert into public.crm_companies(organization_id,business_id,name,industry,uusimaa,employees,projects_over_3000,decision_maker_verified,status,status_evidence,assigned_to,customer_check,contact_check,marketing_check,queue_priority,next_action)
        values($1,$2,$3,'remodeling',true,4,true,true,'OK','Synthetic verified',$4,'clear','clear','clear',$5,$6) returning id`,
        [
          a.orgA,
          code,
          `Synthetic ${String(i).padStart(3, "0")}`,
          a.userId,
          i === 1 ? 1 : i === 0 ? 3 : null,
          i < 5 ? `Next action ${i}` : "",
        ],
      );
      ids.push(row.rows[0].id);
    }
    await store.db.query(
      "insert into public.prospects(organization_id,company_id) select organization_id,id from public.crm_companies where organization_id=$1",
      [a.orgA],
    );
    await store.db.query(
      "insert into public.prospect_research(organization_id,prospect_id,source_url,finding) select organization_id,id,'https://example.invalid','Synthetic' from public.prospects where organization_id=$1",
      [a.orgA],
    );
    await store.db.exec(
      "insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note) select r.organization_id,r.prospect_id,r.id,c,'confirmed','Synthetic' from public.prospect_research r cross join unnest(array['industry','region','employee_count','project_value','decision_maker'])c",
    );
    await store.db.query(
      "insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) select organization_id,id,'OK','Synthetic verified' from public.prospects where organization_id=$1",
      [a.orgA],
    );
    for (const i of [0, 1, 2])
      await store.db.query(
        "insert into public.sales_tasks(organization_id,prospect_id,title,due_at,assigned_to) select organization_id,id,'Synthetic next task',$3,$4 from public.prospects where company_id=$1 and organization_id=$2",
        [ids[i], a.orgA, new Date(now.getTime() + (i === 2 ? 86400000 : -3600000)).toISOString(), a.userId],
      );
    await t.test(
      "only eligible own companies, global sort before pagination and third-page count; target100 and daily20",
      async () => {
        const data = await loadPersonalQueue(client, a.orgA, a.userId, 0, now);
        assert.equal(data.count, 106);
        assert.equal(data.pages, 3);
        assert.equal(data.rows.length, 50);
        assert.equal(data.rows[0].id, ids[1]);
        assert.equal(data.rows[1].id, ids[0]);
        assert.equal(data.rows[2].id, ids[2]);
        assert.equal(data.queueTarget, 100);
        assert.equal(data.dailyTarget, 20);
        assert.equal(data.todayContacts, 0);
        const third = await loadPersonalQueue(client, a.orgA, a.userId, 2, now);
        assert.equal(third.rows.length, 6);
        assert.equal(new Set([...data.rows, ...third.rows].map((r) => r.id)).size, 56);
        assert.ok(
          data.rows.every(
            (r) =>
              r.organization_id === a.orgA && r.assigned_to === a.userId && r.status === "OK" && r.icp_score === 100,
          ),
        );
      },
    );
    await t.test("URL/user spoof and missing sales membership cannot load another person's queue", async () => {
      await assert.rejects(loadPersonalQueue(client, a.orgA, a.orgB, 0, now));
      await store.db.query(
        "delete from public.membership_roles where organization_id=$1 and profile_id=$2 and role_code='sales'",
        [a.orgA, a.userId],
      );
      await assert.rejects(loadPersonalQueue(client, a.orgA, a.userId, 0, now));
      await store.db.query(
        "insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'sales')",
        [a.orgA, a.userId],
      );
    });
    await t.test("database auth.uid scope prevents another active seller from reading this queue", async () => {
      const other = a.orgB;
      await store.db.query("insert into auth.users(id,email) values($1,'other@example.invalid')", [other]);
      await store.db.query("insert into public.profiles(id,display_name) values($1,'Another synthetic seller')", [
        other,
      ]);
      await store.db.query("insert into public.memberships(organization_id,profile_id) values($1,$2)", [a.orgA, other]);
      await store.db.query(
        "insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'sales')",
        [a.orgA, other],
      );
      await store.db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [other]);
        const rows = await tx.query(
          "select id from public.crm_personal_sales_queue where organization_id=$1 and assigned_to=$2",
          [a.orgA, a.userId],
        );
        assert.deepEqual(rows.rows, []);
      });
      await store.db.query(
        "update public.memberships set status='suspended' where organization_id=$1 and profile_id=$2",
        [a.orgA, a.userId],
      );
      await assert.rejects(loadPersonalQueue(client, a.orgA, a.userId, 0, now));
      await store.db.query("update public.memberships set status='active' where organization_id=$1 and profile_id=$2", [
        a.orgA,
        a.userId,
      ]);
    });
    await t.test("source errors, foreign rows or invalid ICP values cannot present a safe queue", async () => {
      for (const mode of ["missing-count", "foreign", "icp"]) {
        fault = mode;
        await assert.rejects(loadPersonalQueue(client, a.orgA, a.userId, 0, now));
      }
      fault = "contact-only";
      assert.equal((await loadPersonalQueue(client, a.orgA, a.userId, 0, now)).rows[0].icp_score, 60);
      fault = "";
    });
    await t.test("missing, conflicting, foreign or invalid targets never become100/20 silently", async () => {
      for (const mode of ["empty", "unavailable", "foreign", "invalid"]) {
        targetMode = mode;
        const q = await loadPersonalQueue(client, a.orgA, a.userId, 0, now);
        assert.equal(q.queueTarget, null);
        assert.equal(q.dailyTarget, null);
        assert.equal(q.count, 106);
      }
      targetMode = "overlap";
      assert.equal((await loadPersonalQueue(client, a.orgA, a.userId, 0, now)).queueTarget, null);
      targetMode = "valid";
    });
    await t.test(
      "newly blocked or re-assigned companies immediately disappear; today's actor events counted not targets or opted-out rows",
      async () => {
        await store.db.query(
          "insert into public.crm_contact_history(organization_id,company_id,actor_id,kind,channel,note,occurred_at) values($1,$2,$3,'contact','phone','Synthetic recorded call',$4)",
          [a.orgA, ids[0], a.userId, new Date(now.getTime() - 1000).toISOString()],
        );
        await store.db.query(
          "insert into public.crm_contact_history(organization_id,company_id,actor_id,kind,channel,note) values($1,$2,$3,'opt_out','phone','Synthetic optout')",
          [a.orgA, ids[1], a.userId],
        );
        const q = await loadPersonalQueue(client, a.orgA, a.userId, 0, new Date());
        assert.equal(q.count, 104);
        assert.equal(
          q.rows.some((r) => [ids[0], ids[1]].includes(r.id)),
          false,
        );
        const expected = Date.parse(helsinkiDay(now).start) <= now.getTime() - 1000 ? 1 : 0;
        assert.equal(q.todayContacts, expected);
        await store.db.query("update public.crm_companies set assigned_to=null where id=$1", [ids[2]]);
        assert.equal((await loadPersonalQueue(client, a.orgA, a.userId, 0, new Date())).count, 103);
      },
    );
  } finally {
    await fixture.stop();
    await store.close();
  }
});
