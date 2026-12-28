import { startAuthFixture } from "../tests/auth/fixture";
import { companyDatabase } from "../tests/company/database";
import { type ChildProcess, spawn } from "node:child_process";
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
  // Synthetic, test-only process configuration, never applied to a remote project.
  await data.db.query(
    "insert into public.sales_pipeline_stages(organization_id,code,label,position) values($1,'fixture_negotiation','Testineuvottelu',2)",
    [account.orgA],
  );
  await data.db.query(
    "insert into public.sales_stage_transitions(organization_id,from_stage_id,to_stage_id) select a.organization_id,a.id,b.id from public.sales_pipeline_stages a join public.sales_pipeline_stages b on a.organization_id=b.organization_id where a.organization_id=$1 and a.code='fixture' and b.code='fixture_negotiation'",
    [account.orgA],
  );
  // Dedicated synthetic eligible company for quick-call tests, independent of
  // the legacy scenario that intentionally blocks its own company at the end.
  const callCompany = (
    await data.db.query<{ id: string }>(
      `insert into public.crm_companies(organization_id,business_id,name,industry,uusimaa,employees,projects_over_3000,decision_maker_verified,status,status_evidence,assigned_to,customer_check,contact_check,marketing_check)
    values($1,'4567890-7','Puheluyritys','remodeling',true,4,true,true,'OK','Synthetic reviewed identity',$2,'clear','clear','clear') returning id`,
      [account.orgA, account.userId],
    )
  ).rows[0].id;
  const callProspect = (
    await data.db.query<{ id: string }>(
      "insert into public.prospects(organization_id,company_id) values($1,$2) returning id",
      [account.orgA, callCompany],
    )
  ).rows[0].id;
  const source = (
    await data.db.query<{ id: string }>(
      "insert into public.prospect_research(organization_id,prospect_id,source_url,finding) values($1,$2,'https://example.invalid','Synthetic call criteria') returning id",
      [account.orgA, callProspect],
    )
  ).rows[0].id;
  await data.db.query(
    "insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note) select $1,$2,$3,c,'confirmed','Synthetic confirmed criterion' from unnest(array['industry','region','employee_count','project_value','decision_maker']) c",
    [account.orgA, callProspect, source],
  );
  await data.db.query(
    "insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) values($1,$2,'OK','Synthetic authorized review')",
    [account.orgA, callProspect],
  );
  await data.db.query(
    "insert into public.crm_contacts(organization_id,company_id,name,phone) values($1,$2,'Synteettinen päättäjä','+358 40 123 4567')",
    [account.orgA, callCompany],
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
    await run(["node_modules/@playwright/test/cli.js", "test", "--config=playwright.company.config.ts"]);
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
  console.error("Company E2E failed; local DB only, see test output.");
  process.exitCode = 1;
});
