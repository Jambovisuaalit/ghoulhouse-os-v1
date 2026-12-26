import { startAuthFixture } from "../tests/auth/fixture";
import { companyDatabase } from "../tests/company/database";
import { type ChildProcess, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";

async function main() {
  const data = await companyDatabase();
  const fixture = await startAuthFixture(data.handler);
  const account = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
  // Initialize local synthetic tenant through adapter, then configure test-only owner.
  await data.handler({
    url: new URL(`${fixture.url}/rest/v1/rpc/gh_has_permission`),
    method: "POST",
    body: { p_org: account.orgA, p_permission: "sales.read" },
    accept: "",
    userId: account.userId,
    orgA: account.orgA,
    orgB: account.orgB,
  });
  await data.db.query(
    "insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'management')",
    [account.orgA, account.userId],
  );
  await data.db.query("select set_config('request.jwt.claim.sub',$1,false)", [account.userId]);
  await data.db.query(
    `insert into public.crm_companies(organization_id,business_id,name,industry,uusimaa,employees,projects_over_3000,decision_maker_verified,status,status_evidence,assigned_to)
 values($1,'1234567-1','Tutkimusyritys','remodeling',true,4,true,true,'OK','Synthetic existing research', $2)`,
    [account.orgA, account.userId],
  );
  const reviewer = randomUUID();
  await data.db.query("insert into auth.users(id,email) values($1,$2)", [reviewer, "reviewer@example.invalid"]);
  await data.db.query("insert into public.profiles(id,display_name) values($1,$2)", [reviewer, "Independent reviewer"]);
  await data.db.query("insert into public.memberships(organization_id,profile_id) values($1,$2)", [
    account.orgA,
    reviewer,
  ]);
  for (const role of ["sales", "management"])
    await data.db.query("insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,$3)", [
      account.orgA,
      reviewer,
      role,
    ]);
  await data.db.query(
    "update public.crm_companies set customer_check='clear',contact_check='clear',marketing_check='clear' where organization_id=$1",
    [account.orgA],
  );
  await data.db.query(
    "insert into public.prospects(organization_id,company_id) select organization_id,id from public.crm_companies where organization_id=$1",
    [account.orgA],
  );
  await data.db.query(
    "insert into public.prospect_research(organization_id,prospect_id,source_url,finding) select organization_id,id,'https://example.invalid','Synthetic source' from public.prospects where organization_id=$1",
    [account.orgA],
  );
  await data.db.exec(
    "insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note) select r.organization_id,r.prospect_id,r.id,c,'confirmed','Synthetic' from public.prospect_research r cross join unnest(array['industry','region','employee_count','project_value','decision_maker']) c",
  );
  await data.db.query(
    "insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) select organization_id,id,'OK','Synthetic' from public.prospects where organization_id=$1",
    [account.orgA],
  );
  await data.db.query(
    "insert into public.sales_opportunities(organization_id,company_id,prospect_id,stage_id,title,next_action) select p.organization_id,p.company_id,p.id,s.id,'Kaupallinen testimahdollisuus','Valmistele tarjous' from public.prospects p join public.sales_pipeline_stages s on s.organization_id=p.organization_id where p.organization_id=$1",
    [account.orgA],
  );
  const env = {
    ...process.env,
    GH_OS_AUTH_ENABLED: "true",
    GH_OS_APP_ORIGIN: "http://127.0.0.1:3100",
    NEXT_PUBLIC_SUPABASE_URL: fixture.url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: fixture.key,
    GH_TEST_AUTH_URL: fixture.url,
    GH_COMPANY_E2E: "true",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  let server: ChildProcess | undefined;
  const run = async (args: string[]) => {
    const p = spawn(process.execPath, args, { env, stdio: "inherit" });
    const [status] = await once(p, "exit");
    if (status !== 0) throw Error(`Local test failed (${status})`);
  };
  try {
    await run(["node_modules/next/dist/bin/next", "build"]);
    server = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3100"],
      { env, stdio: "inherit" },
    );
    let ready = false;
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch("http://127.0.0.1:3100/login")).ok) {
          ready = true;
          break;
        }
      } catch {
        /* Wait only for isolated local server. */
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    if (!ready) throw Error("Test server unavailable");
    await run([
      "node_modules/@playwright/test/cli.js",
      "test",
      "--config=playwright.commercial.config.ts",
      "--grep=phase1",
    ]);
    // Independent reviewer uses actual authenticated SQL/RPC, no app bypass.
    await data.db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [reviewer]);
      await tx.exec(`select set_config('request.jwt.claims','{"is_anonymous":false}',true)`);
      const offer = await tx.query<{ id: string }>("select id from public.commercial_offers where organization_id=$1", [
        account.orgA,
      ]);
      if (offer.rows.length !== 1) throw Error("Missing persisted offer");
      await tx.query("select public.gh_commercial_approve($1,$2,$3)", [
        account.orgA,
        offer.rows[0].id,
        "Independent SQL test review",
      ]);
    });
    // Operator fixture ONLY: no source-registration endpoint or production data.
    await data.db.query("select set_config('request.jwt.claim.sub',$1,false)", [account.userId]);
    const target = (
      await data.db.query<{ id: string; company_id: string; opportunity_id: string; version: number }>(
        "select id,company_id,opportunity_id,version from public.commercial_offers where organization_id=$1",
        [account.orgA],
      )
    ).rows[0];
    const contact = (
      await data.db.query<{ id: string }>(
        "insert into public.crm_contacts(organization_id,company_id,name,email) values($1,$2,'Synthetic buyer','buyer@example.invalid') returning id",
        [account.orgA, target.company_id],
      )
    ).rows[0].id;
    const clientDiscovery = {
      current_state: "Synthetic",
      need: "Synthetic",
      budget: "Synthetic",
      decision_maker: "Synthetic",
      timeline: "Synthetic",
    };
    await data.db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [account.userId]);
      await tx.query("select public.gh_sales_record($1,$2,'discovery',$3::jsonb)", [
        account.orgA,
        target.opportunity_id,
        JSON.stringify(clientDiscovery),
      ]);
    });
    for (const [purpose, type] of [
      ["delivery", "delivery_receipt"],
      ["customer_acceptance", "written_acceptance"],
    ]) {
      const source = (
        await data.db.query<{ id: string }>(
          "insert into public.commercial_evidence_sources(organization_id,company_id,opportunity_id,offer_id,offer_version,contact_id,purpose,evidence_type,approver_name,approver_position,occurred_at,source_ref,content_sha256,inspected_by,expires_at,service_scope,contract_months) values($1,$2,$3,$4,$5,$6,$7,$8,'Synthetic buyer','Synthetic role',clock_timestamp(),$9,$10,$11,clock_timestamp()+interval '1 day','Synthetic service',3) returning id",
          [
            account.orgA,
            target.company_id,
            target.opportunity_id,
            target.id,
            target.version,
            contact,
            purpose,
            type,
            `synthetic-source-${randomUUID()}`,
            "a".repeat(64),
            account.userId,
          ],
        )
      ).rows[0].id;
      await data.db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [reviewer]);
        await tx.query(
          "select public.gh_commercial_evidence_event($1,$2,'verified','Synthetic independent source review')",
          [account.orgA, source],
        );
      });
    }
    const oldStage = (
      await data.db.query<{ stage_id: string }>("select stage_id from public.sales_opportunities where id=$1", [
        target.opportunity_id,
      ])
    ).rows[0].stage_id;
    const proposal = (
      await data.db.query<{ id: string }>(
        "insert into public.sales_pipeline_stages(organization_id,code,label,position) values($1,'proposal','PROPOSAL',2) returning id",
        [account.orgA],
      )
    ).rows[0].id;
    const won = (
      await data.db.query<{ id: string }>(
        "insert into public.sales_pipeline_stages(organization_id,code,label,position,outcome) values($1,'won','WON',3,'won') returning id",
        [account.orgA],
      )
    ).rows[0].id;
    await data.db.query("insert into public.sales_stage_transitions values($1,$2,$3),($1,$3,$4)", [
      account.orgA,
      oldStage,
      proposal,
      won,
    ]);
    await run([
      "node_modules/@playwright/test/cli.js",
      "test",
      "--config=playwright.commercial.config.ts",
      "--grep=phase2",
      "--output=test-results/commercial-approved",
    ]);
  } finally {
    if (server && server.exitCode === null) {
      const stopped = once(server, "exit");
      server.kill("SIGTERM");
      await stopped;
    }
    await fixture.stop();
    await data.close();
  }
}
main().catch(() => {
  console.error("Commercial E2E failed; local DB only, see test output.");
  process.exitCode = 1;
});
