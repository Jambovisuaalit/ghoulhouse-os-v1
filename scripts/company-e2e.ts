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
  await data.db.query(
    "insert into public.crm_companies(organization_id,business_id,name) values($1,'4567890-7','Linked intake synthetic company')",
    [account.orgA],
  );
  // Synthetic intake sources only in this disposable DB. No imported real rows.
  for (const [source_row, name, business_id, kind, status, linked] of [
    [1, "Intake unidentified synthetic", null, "prospect", "EPÄSELVÄ", false],
    [2, "Intake verify synthetic", "2345678-0", "prospect", "HOLD", false],
    [3, "Intake linked synthetic", "4567890-7", "prospect", "EPÄSELVÄ", true],
    [4, "Intake blocked synthetic", null, "suppression", "ESTO", false],
  ] as const) {
    await data.db.query(
      `insert into public.crm_intake_records(organization_id,source_name,source_version,source_row,source_kind,name,business_id,review_status,raw_record,linked_company_id)
      values($1,'Synthetic intake','v1',$2,$3,$4,$5,$6,'{}',case when $7::boolean then (select id from public.crm_companies where organization_id=$1 and business_id='4567890-7') else null end)`,
      [account.orgA, source_row, kind, name, business_id, status, linked],
    );
  }
  // Synthetic, test-only process configuration, never applied to a remote project.
  await data.db.query(
    "insert into public.sales_pipeline_stages(organization_id,code,label,position) values($1,'fixture_negotiation','Testineuvottelu',2)",
    [account.orgA],
  );
  await data.db.query(
    "insert into public.sales_stage_transitions(organization_id,from_stage_id,to_stage_id) select a.organization_id,a.id,b.id from public.sales_pipeline_stages a join public.sales_pipeline_stages b on a.organization_id=b.organization_id where a.organization_id=$1 and a.code='fixture' and b.code='fixture_negotiation'",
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
