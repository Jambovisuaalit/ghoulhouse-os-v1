import { NextRequest } from "next/server";

import { PGlite } from "@electric-sql/pglite";

import { POST } from "../../src/app/workspace/crm/call/save/route";
import { callInput, callOutcomes, phoneHref } from "../../src/lib/crm/quick-call";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";

const org = "20000000-0000-4000-8000-000000000001",
  company = "30000000-0000-4000-8000-000000000001",
  seller = "10000000-0000-4000-8000-000000000001",
  foreign = "10000000-0000-4000-8000-000000000003";
async function setup() {
  const db = new PGlite();
  await db.exec(await readFile("supabase/tests/rbac/postgres-auth-fixture.sql", "utf8"));
  for (const name of (await readdir("supabase/migrations")).filter((n) => n.endsWith(".sql")).sort()) {
    if (name.includes("_revenue_engine_database"))
      await db.exec(await readFile("supabase/tests/revenue/upgrade-fixture.sql", "utf8"));
    await db.exec(await readFile("supabase/migrations/" + name, "utf8"));
  }
  const sql = await readFile("supabase/tests/commercial/acceptance.sql", "utf8");
  assert.match(sql, /rollback;\s*$/);
  await db.exec(sql.replace(/rollback;\s*$/, "commit;"));
  const call = <T = Record<string, unknown>>(query: string, args: unknown[] = [], actor = seller) =>
    db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
      await tx.exec(`select set_config('request.jwt.claims','{"is_anonymous":false}',true)`);
      return tx.query<T>(query, args);
    });
  const contact = (
    await call<{ id: string }>(
      "insert into public.crm_contacts(organization_id,company_id,name,phone) values($1,$2,'Synthetic buyer','+358 40 123 4567') returning id",
      [org, company],
    )
  ).rows[0].id;
  const args = (outcome = "not_reached", request = randomUUID()) => [
    org,
    company,
    contact,
    outcome,
    "Sovittu seuraava toimenpide",
    "Synteettinen muistiinpano",
    request,
  ];
  const save = (values: unknown[], actor = seller) =>
    call<{ id: string }>("select public.gh_crm_quick_call($1,$2,$3,$4,$5,$6,$7) as id", values, actor);
  return { db, call, contact, args, save };
}
const denied = (e: unknown) => ["23514", "42501"].includes((e as { code: string }).code);
test("six Finnish outcomes and strict dial links do not permit URI injection", () => {
  assert.equal(Object.keys(callOutcomes).length, 6);
  assert.equal(phoneHref("+358 (40) 123-4567"), "tel:+358401234567");
  for (const input of ["javascript:alert(1)", "tel:+35840", "+123;ext=1", "+12", "+358\n40123456", "+35840?x=y"])
    assert.equal(phoneHref(input), null);
  const data = {
    company_id: company,
    contact_id: "",
    outcome: "call_later",
    next_action: "Soita sovittuna aikana",
    note: "",
    request_id: randomUUID(),
  };
  assert.ok(callInput.safeParse(data).success);
  assert.equal(callInput.safeParse({ ...data, next_action: "" }).success, false);
});
for (const outcome of Object.keys(callOutcomes))
  test(`atomic call result ${outcome} uses original history and does not grant permission`, async () => {
    const f = await setup();
    try {
      const values = f.args(outcome),
        result = await f.save(values);
      assert.equal((await f.save(values)).rows[0].id, result.rows[0].id);
      const h = (await f.call("select * from public.crm_contact_history where id=$1", [result.rows[0].id])).rows[0];
      const c = (await f.call("select status,next_action from public.crm_companies where id=$1", [company])).rows[0];
      assert.equal(h.call_outcome, outcome);
      assert.equal(h.channel, "phone");
      assert.equal(h.call_next_action, c.next_action);
      assert.equal(h.call_contact_id, f.contact);
      assert.equal(c.status, outcome === "do_not_contact" ? "ESTO" : "HOLD");
      assert.equal((await f.call("select public.gh_crm_ready($1,$2) as ready", [org, company])).rows[0].ready, false);
      assert.equal(
        (await f.call("select id from public.crm_contact_history where call_request_id=$1", [values[6]])).rows.length,
        1,
      );
      await assert.rejects(f.save([...values.slice(0, 5), "Different note", values[6]]), denied);
      if (outcome === "do_not_contact") {
        assert.equal(
          (await f.call("select * from public.suppression_list where company_id=$1", [company])).rows.length,
          1,
        );
        assert.equal(
          (await f.call("select id from public.sales_tasks where automation_key='contact_followup' and status='open'"))
            .rows.length,
          0,
        );
      } else await assert.rejects(f.save(f.args()), denied);
    } finally {
      await f.db.close();
    }
  });
test("call RPC rejects foreign company/contact, missing permission and stale eligibility with zero partial writes", async () => {
  const f = await setup();
  try {
    const v = f.args();
    await assert.rejects(f.save(v, foreign), denied);
    await assert.rejects(f.save([...v.slice(0, 2), randomUUID(), ...v.slice(3)]), denied);
    await assert.rejects(f.save([...v.slice(0, 3), "forged", ...v.slice(4)]), denied);
    await assert.rejects(f.save([...v.slice(0, 4), "", ...v.slice(5)]), denied);
    await assert.rejects(
      f.call("update public.crm_contact_history set call_outcome=$1", ["interested"]),
      /permission/i,
    );
    assert.equal((await f.call("select * from public.crm_contact_history")).rows.length, 0);
    await f.db.query("delete from public.membership_roles where organization_id=$1 and profile_id=$2", [org, seller]);
    await assert.rejects(f.save(v), denied);
  } finally {
    await f.db.close();
  }
});
test("a next-action write failure rolls back history, hold transition, audit and automatic follow-up together", async () => {
  const f = await setup();
  try {
    const snapshot = async () => {
      const result: Record<string, unknown> = {};
      for (const t of ["crm_companies", "crm_contact_history", "sales_tasks", "company_events", "suppression_list"])
        result[t] = (await f.db.query(`select to_jsonb(t) as row from public.${t} t order by to_jsonb(t)::text`)).rows;
      return result;
    };
    await f.db.exec(
      `create function public.synthetic_reject_next() returns trigger language plpgsql as $$ begin if new.next_action='Reject synthetic write' then raise exception 'Synthetic final-write failure';end if;return new;end $$;create trigger synthetic_reject_next before update on public.crm_companies for each row execute function public.synthetic_reject_next();`,
    );
    const before = await snapshot(),
      v = f.args();
    v[4] = "Reject synthetic write";
    await assert.rejects(f.save(v), /Synthetic final-write failure/);
    assert.deepEqual(await snapshot(), before);
  } finally {
    await f.db.close();
  }
});
test("cross-origin call recording is denied before identity or data writes", async () => {
  process.env.GH_OS_AUTH_ENABLED = "true";
  process.env.GH_OS_APP_ORIGIN = "http://127.0.0.1:3100";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:9999";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_synthetic";
  assert.equal(
    (
      await POST(
        new NextRequest("http://127.0.0.1:3100/workspace/crm/call/save", {
          method: "POST",
          headers: { origin: "https://example.invalid" },
          body: new URLSearchParams({ company_id: company }),
        }),
      )
    ).status,
    403,
  );
});
