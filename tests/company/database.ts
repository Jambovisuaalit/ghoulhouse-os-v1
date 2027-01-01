import { PGlite } from "@electric-sql/pglite";

import type { LocalDataHandler } from "../auth/fixture";
import { readdir, readFile } from "node:fs/promises";

// SQL-backed REST subset ONLY for loopback tests. Not a PostgREST replacement or app code.
export async function companyDatabase(options: { nextAction?: boolean } = {}) {
  const db = new PGlite();
  await db.exec(await readFile("supabase/tests/rbac/postgres-auth-fixture.sql", "utf8"));
  for (const name of (await readdir("supabase/migrations")).filter((n) => n.endsWith(".sql")).sort())
    await db.exec(await readFile(`supabase/migrations/${name}`, "utf8"));
  if (options.nextAction) {
    await db.exec(await readFile("tests/dashboard/work-task-fixture.sql", "utf8"));
    await db.exec(await readFile("supabase/candidates/gh_next_action_engine_v1.sql", "utf8"));
  }
  let seeded = false;
  const tables = new Set([
    ...(options.nextAction ? ["work_tasks"] : []),
    "crm_companies",
    "crm_personal_sales_queue",
    "suppression_list",
    "crm_intake_records",
    "crm_contactable_companies",
    "crm_noncontactable_companies",
    "crm_contacts",
    "crm_contact_history",
    "crm_import_reports",
    "prospects",
    "prospect_research",
    "prospect_verifications",
    "prospect_reviews",
    "sales_opportunities",
    "sales_pipeline_stages",
    "sales_stage_transitions",
    "sales_tasks",
    "company_events",
    "crm_active_opportunities",
    "commercial_catalog_versions",
    "commercial_products",
    "commercial_catalog_releases",
    "commercial_offers",
    "commercial_offer_approvals",
    "commercial_contract_drafts",
    "commercial_contract_status",
    "commercial_contract_events",
    "commercial_contract_signatures",
  ]);
  const ident = (value: string) => {
    if (!/^[a-z_][a-z0-9_]*$/.test(value)) throw Error("Bad test identifier");
    return `"${value}"`;
  };
  const handler: LocalDataHandler = async ({ url, method, body, accept, userId, orgA, orgB }) => {
    const resource = url.pathname.replace("/rest/v1/", "");
    if (!tables.has(resource) && !resource.startsWith("rpc/")) return null;
    // PGlite transactions serialize all requests; roles/settings never leak to another request.
    return db.transaction(async (tx) => {
      if (!seeded) {
        await tx.query("insert into auth.users(id,email) values($1,$2)", [userId, "fixture@example.invalid"]);
        await tx.query("insert into public.profiles(id,display_name) values($1,$2)", [userId, "Fixture seller"]);
        for (const org of [orgA, orgB]) {
          await tx.query("insert into public.organizations(id,name) values($1,$2)", [
            org,
            org === orgA ? "Synthetic A" : "Synthetic B",
          ]);
          await tx.query("insert into public.memberships(organization_id,profile_id) values($1,$2)", [org, userId]);
          await tx.query(
            "insert into public.membership_roles(organization_id,profile_id,role_code) values($1,$2,'sales')",
            [org, userId],
          );
        }
        // Only synthetic operator-approved stage catalog, never seeded in deployment migration.
        await tx.query(
          "insert into public.sales_pipeline_stages(organization_id,code,label,position) values($1,'fixture','Testivaihe',1)",
          [orgA],
        );
        seeded = true;
      }
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [userId]);
      await tx.exec(`select set_config('request.jwt.claims','{"is_anonymous":false}',true)`);
      try {
        // Savepoint lets expected failures roll back effects and still return an HTTP error.
        await tx.exec("savepoint rest_call");
        const q = tx;
        return await (async () => {
          if (resource.startsWith("rpc/")) {
            if (resource === "rpc/gh_has_permission") {
              const r = await q.query<{ value: boolean }>("select public.gh_has_permission($1,$2) as value", [
                body.p_org,
                body.p_permission,
              ]);
              return { status: 200, data: r.rows[0].value };
            }
            if (resource === "rpc/gh_finance_overview") {
              const result = await q.query<{ value: unknown }>("select public.gh_finance_overview($1,$2) as value", [
                body.p_org,
                body.p_period,
              ]);
              return { status: 200, data: result.rows[0].value };
            }
            if (resource === "rpc/gh_commercial_active_catalog_ids") {
              const result = await q.query<{ value: unknown }>(
                "select public.gh_commercial_active_catalog_ids($1) as value",
                [body.p_org],
              );
              return { status: 200, data: result.rows[0].value };
            }
            if (resource === "rpc/gh_crm_opportunity_owner_labels") {
              const result = await q.query<{ value: unknown }>(
                "select public.gh_crm_opportunity_owner_labels($1,$2::uuid[]) as value",
                [body.p_org, body.p_opportunity_ids],
              );
              return { status: 200, data: result.rows[0].value };
            }
            if (resource === "rpc/gh_crm_company_owner_labels") {
              const result = await q.query<{ value: unknown }>(
                "select public.gh_crm_company_owner_labels($1,$2::uuid[]) as value",
                [body.p_org, body.p_company_ids],
              );
              return { status: 200, data: result.rows[0].value };
            }
            if (resource === "rpc/gh_crm_ready") {
              const r = await q.query<{ value: boolean }>("select public.gh_crm_ready($1,$2) as value", [
                body.p_org,
                body.p_company,
              ]);
              return { status: 200, data: r.rows[0].value };
            }
            const commercial: Record<string, readonly string[]> = {
              ...(options.nextAction
                ? {
                    "rpc/gh_next_action_snapshot": ["p_org"],
                    "rpc/gh_save_next_action_context": [
                      "p_org",
                      "p_kind",
                      "p_task",
                      "p_impact",
                      "p_dependencies",
                      "p_revision",
                    ],
                  }
                : {}),
              "rpc/gh_commercial_contract_status": [
                "p_org",
                "p_contract",
                "p_status",
                "p_evidence_reference",
                "p_evidence_note",
                "p_verified",
              ],
              "rpc/gh_commercial_catalog": ["p_org", "p_code", "p_version", "p_terms", "p_products"],
              "rpc/gh_commercial_release": ["p_org", "p_catalog"],
              "rpc/gh_commercial_offer": [
                "p_org",
                "p_opportunity",
                "p_catalog",
                "p_title",
                "p_lines",
                "p_previous",
                "p_request",
              ],
              "rpc/gh_commercial_approve": ["p_org", "p_offer", "p_reason"],
              "rpc/gh_commercial_contract": ["p_org", "p_offer"],
            };
            const args = commercial[resource];
            if (args) {
              const vals = args.map((key) =>
                typeof body[key] === "object" && body[key] !== null ? JSON.stringify(body[key]) : body[key],
              );
              const placeholders = args.map((_, i) => `$${i + 1}`).join(",");
              const result = await q.query<{ value: string }>(
                `select public.${ident(resource.slice(4))}(${placeholders}) as value`,
                vals,
              );
              return { status: 200, data: result.rows[0].value };
            }
            return { status: 404, data: {} };
          }
          const values: unknown[] = [];
          const bind = (v: unknown) => {
            values.push(v);
            return `$${values.length}`;
          };
          const filters: string[] = [];
          for (const [key, val] of url.searchParams) {
            if (["select", "order", "offset", "limit"].includes(key)) continue;
            if (val.startsWith("in.(") && val.endsWith(")")) {
              const members = val
                .slice(4, -1)
                .split(",")
                .map((v) => v.replace(/^"|"$/g, ""));
              filters.push(`${ident(key)} in (${members.map(bind).join(",")})`);
              continue;
            }
            const match = /^(eq|neq|is|ilike|gte|lte|gt|lt)\.(.*)$/.exec(val);
            if (!match) continue;
            const op = { eq: "=", neq: "<>", is: "is", ilike: "ilike", gte: ">=", lte: "<=", gt: ">", lt: "<" }[
              match[1] as "eq"
            ];
            filters.push(`${ident(key)} ${op} ${match[1] === "is" ? "null" : bind(match[2])}`);
          }
          const where = filters.length ? ` where ${filters.join(" and ")}` : "";
          const rawSelect = url.searchParams.get("select") ?? "*";
          const select = rawSelect === "*" ? "*" : rawSelect.split(",").map(ident).join(",");
          let sql = "";
          if (method === "POST") {
            const keys = Object.keys(body);
            sql = `insert into public.${ident(resource)} (${keys.map(ident).join(",")}) values (${keys.map((k) => bind(body[k])).join(",")}) returning ${select}`;
          } else if (method === "PATCH") {
            const assignments = Object.keys(body).map((k) => `${ident(k)}=${bind(body[k])}`);
            sql = `update public.${ident(resource)} set ${assignments.join(",")}${where} returning ${select}`;
          } else {
            const fields = url.searchParams.get("select") === "*" ? "*" : select;
            sql = `select ${fields} from public.${ident(resource)}${where}`;
            const order = url.searchParams.get("order");
            if (order)
              sql +=
                " order by " +
                order
                  .split(",")
                  .map((part) => {
                    const [col, direction] = part.split(".");
                    return ident(col) + (direction === "desc" ? " desc" : " asc");
                  })
                  .join(",");
            const limit = Math.min(500, Number(url.searchParams.get("limit") ?? 500));
            const offset = Number(url.searchParams.get("offset") ?? 0);
            sql += ` limit ${Math.max(0, limit)} offset ${Math.max(0, offset)}`;
          }
          const result = await q.query(sql, values);
          const count =
            method === "GET" || method === "HEAD"
              ? Number(
                  (
                    await q.query<{ n: number }>(
                      `select count(*)::int as n from public.${ident(resource)}${where}`,
                      values,
                    )
                  ).rows[0].n,
                )
              : result.rows.length;
          if (accept.includes("vnd.pgrst.object"))
            return result.rows.length === 1
              ? { status: 200, data: result.rows[0] }
              : result.rows.length === 0
                ? { status: 200, data: null }
                : { status: 406, data: { code: "PGRST116" } };
          return { status: 200, data: result.rows, count };
        })();
      } catch (error) {
        await tx.exec("rollback to savepoint rest_call");
        const code = (error as { code?: string }).code ?? "XX000";
        return {
          status: code === "42501" ? 403 : 400,
          data: { code, message: "Synthetic database rejected operation" },
        };
      }
    });
  };
  return { db, handler, close: () => db.close() };
}
