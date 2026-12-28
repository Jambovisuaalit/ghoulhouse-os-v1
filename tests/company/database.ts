import { PGlite } from "@electric-sql/pglite";

import type { LocalDataHandler } from "../auth/fixture";
import { readdir, readFile } from "node:fs/promises";

// SQL-backed REST subset ONLY for loopback tests. Not a PostgREST replacement or app code.
export async function companyDatabase(order: "chronological" | "production-first" = "chronological") {
  const db = new PGlite();
  await db.exec(await readFile("supabase/tests/rbac/postgres-auth-fixture.sql", "utf8"));
  const migrations = (await readdir("supabase/migrations")).filter((n) => n.endsWith(".sql")).sort();
  const master = migrations.find((n) => n.includes("_gh_master_data_database_enforcement_v1"));
  if (!master) throw new Error("Production master-data migration required");
  const chain =
    order === "production-first"
      ? [...migrations.slice(0, 7), master, ...migrations.slice(7).filter((n) => n !== master)]
      : migrations;
  for (const name of chain) await db.exec(await readFile(`supabase/migrations/${name}`, "utf8"));
  let seeded = false;
  const tables = new Set([
    "crm_companies",
    "crm_intake_records",
    "crm_intake_research",
    "crm_intake_identity_events",
    "crm_contactable_companies",
    "crm_noncontactable_companies",
    "crm_contacts",
    "crm_contact_imports",
    "crm_sales_records",
    "commercial_evidence_sources",
    "commercial_evidence_events",
    "commercial_handoffs",
    "crm_contact_import_events",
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
            if (resource === "rpc/gh_crm_ready") {
              const r = await q.query<{ value: boolean }>("select public.gh_crm_ready($1,$2) as value", [
                body.p_org,
                body.p_company,
              ]);
              return { status: 200, data: r.rows[0].value };
            }
            const commercial: Record<string, readonly string[]> = {
              "rpc/gh_crm_intake_identity": [
                "p_org",
                "p_intake",
                "p_business_id",
                "p_official_name",
                "p_source_ref",
                "p_note",
                "p_expected",
                "p_attested",
              ],
              "rpc/gh_contact_import_preview": ["p_org", "p_request", "p_source", "p_rows"],
              "rpc/gh_contact_import_commit": ["p_org", "p_import"],
              "rpc/gh_prospect_stage": ["p_org", "p_prospect", "p_stage"],
              "rpc/gh_sales_record": ["p_org", "p_opportunity", "p_kind", "p_payload"],
              "rpc/gh_commercial_gate": ["p_org", "p_opportunity", "p_phase"],
              "rpc/gh_commercial_evidence_event": ["p_org", "p_source", "p_event", "p_reason"],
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
            const match = /^(eq|neq|is|ilike)\.(.*)$/.exec(val);
            if (!match) continue;
            const op = { eq: "=", neq: "<>", is: "is", ilike: "ilike" }[match[1] as "eq"];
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
          if (accept.includes("vnd.pgrst.object"))
            return result.rows.length === 1
              ? { status: 200, data: result.rows[0] }
              : result.rows.length === 0
                ? { status: 200, data: null }
                : { status: 406, data: { code: "PGRST116" } };
          return { status: 200, data: result.rows, count: result.rows.length };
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
