import { startAuthFixture } from "../tests/auth/fixture";
import { companyDatabase } from "../tests/company/database";
import { type ChildProcess, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";

async function main() {
  const data = await companyDatabase({ nextAction: true });
  let unavailable = false;
  const fixture = await startAuthFixture(async (request) =>
    unavailable && request.url.pathname.endsWith("/rpc/gh_next_action_snapshot")
      ? { status: 503, data: { code: "TEST_UNAVAILABLE" } }
      : data.handler(request),
  );
  let server: ChildProcess | undefined;
  try {
    const account = await fetch(`${fixture.url}/_fixture`).then((r) => r.json());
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
    const ids = [randomUUID(), randomUUID(), randomUUID()];
    await data.db.query(
      `insert into public.work_tasks(id,organization_id,assigned_to,title,status,due_at,priority) values
      ($1,$4,$5,'Varmenna asiakkaan aineisto','open',now()-interval '1 day',1),
      ($2,$4,$5,'Toimita asiakkaan julkaisu','open',now()+interval '1 day',3),
      ($3,$4,$5,'Päivitä sisäinen muistio','open',now()-interval '1 day',5)`,
      [...ids, account.orgA, account.userId],
    );
    await data.db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [account.userId]);
      for (const [index, id] of ids.entries())
        await tx.query("select public.gh_save_next_action_context($1,'work',$2,$3,$4::jsonb,0)", [
          account.orgA,
          id,
          index === 1 ? 3 : 1,
          JSON.stringify(index === 1 ? [{ kind: "work", id: ids[0] }] : []),
        ]);
    });
    const env = {
      ...process.env,
      GH_OS_AUTH_ENABLED: "true",
      GH_OS_APP_ORIGIN: "http://127.0.0.1:3100",
      NEXT_PUBLIC_SUPABASE_URL: fixture.url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: fixture.key,
      GH_TEST_AUTH_URL: fixture.url,
      NEXT_TELEMETRY_DISABLED: "1",
    };
    const run = async (args: string[]) => {
      const child = spawn(process.execPath, args, { env, stdio: "inherit" });
      const [status] = await once(child, "exit");
      if (status !== 0) throw Error(`Next action test failed (${status})`);
    };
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
        /* Wait for local server. */
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    if (!ready) throw Error("Local server unavailable");
    const browser = async (pattern: string, output: string) =>
      run([
        "node_modules/@playwright/test/cli.js",
        "test",
        "--config=playwright.next-action.config.ts",
        "--grep",
        pattern,
        "--output",
        output,
      ]);
    await browser("one explained action", "test-results/next-action/main");
    const done = await data.db.query<{ status: string }>("select status from public.work_tasks where id=$1", [ids[0]]);
    if (done.rows[0]?.status !== "done") throw Error("Task completion must persist in PostgreSQL");
    await data.db.query("update public.work_tasks set status='done' where id=$1", [ids[1]]);
    await data.db.query("delete from public.next_action_context where task_id=$1", [ids[2]]);
    await browser("unreviewed work", "test-results/next-action/unreviewed");
    await data.db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [account.userId]);
      await tx.query("select public.gh_save_next_action_context($1,'work',$2,null,$3::jsonb,1)", [
        account.orgA,
        ids[2],
        JSON.stringify([{ kind: "work", id: ids[0] }]),
      ]);
    });
    await data.db.query("update public.work_tasks set status='cancelled' where id=$1", [ids[0]]);
    await browser("blocked work", "test-results/next-action/blocked");
    await data.db.query("update public.work_tasks set status='done' where id=$1", [ids[2]]);
    await browser("verified empty", "test-results/next-action/empty");
    unavailable = true;
    await browser("unavailable source", "test-results/next-action/unavailable");
  } finally {
    if (server && server.exitCode === null) {
      const exit = once(server, "exit");
      server.kill("SIGTERM");
      await exit;
    }
    await fixture.stop();
    await data.close();
  }
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Next action test failed");
  process.exitCode = 1;
});
