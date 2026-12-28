import { PGlite } from "@electric-sql/pglite";

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
// Catalog definitions only: no customer/contact/source/offer rows or auth tokens.
export const catalogSql = `with relations as (
 select c.*,n.nspname from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname in ('public','gh_private') and c.relkind in ('r','v','p')
 and not exists(select 1 from pg_depend d where d.objid=c.oid and d.classid='pg_class'::regclass and d.deptype='e')
), objects as (
 select 'relation:'||nspname||'.'||relname as key,
 jsonb_build_object('kind',relkind,'rls',relrowsecurity,'force_rls',relforcerowsecurity,
 'view',case when relkind='v' then pg_get_viewdef(oid,true) end) as value from relations
 union all select 'column:'||r.nspname||'.'||r.relname||'.'||a.attname,
 jsonb_build_object('type',format_type(a.atttypid,a.atttypmod),'not_null',a.attnotnull,
 'default',pg_get_expr(d.adbin,d.adrelid),'identity',a.attidentity,'generated',a.attgenerated)
 from relations r join pg_attribute a on a.attrelid=r.oid and a.attnum>0 and not a.attisdropped
 left join pg_attrdef d on d.adrelid=r.oid and d.adnum=a.attnum
 union all select 'constraint:'||r.nspname||'.'||r.relname||'.'||c.conname,to_jsonb(pg_get_constraintdef(c.oid,true))
 from relations r join pg_constraint c on c.conrelid=r.oid
 union all select 'index:'||r.nspname||'.'||i.relname,to_jsonb(pg_get_indexdef(i.oid))
 from relations r join pg_index x on x.indrelid=r.oid join pg_class i on i.oid=x.indexrelid
 union all select 'trigger:'||r.nspname||'.'||r.relname||'.'||t.tgname,
 jsonb_build_object('enabled',t.tgenabled,'definition',pg_get_triggerdef(t.oid,true))
 from relations r join pg_trigger t on t.tgrelid=r.oid and not t.tgisinternal
 union all select 'policy:'||p.schemaname||'.'||p.tablename||'.'||p.policyname,
 jsonb_build_object('roles',p.roles,'cmd',p.cmd,'permissive',p.permissive,'using',p.qual,'check',p.with_check)
 from pg_policies p join relations r on r.nspname=p.schemaname and r.relname=p.tablename
 union all select 'function:'||n.nspname||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')',
 jsonb_build_object('definition',pg_get_functiondef(p.oid),'config',p.proconfig,'security_definer',p.prosecdef,
 'api_grants',coalesce((select jsonb_agg(x.grantee::regrole::text||':'||x.privilege_type order by x.grantee::regrole::text,x.privilege_type)
 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
 where x.grantee=0 or x.grantee in(select oid from pg_roles where rolname in('anon','authenticated','service_role'))),'[]'::jsonb))
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname in('public','gh_private') and p.prokind='f'
 and not exists(select 1 from pg_depend d where d.objid=p.oid and d.classid='pg_proc'::regclass and d.deptype='e')
 union all select 'grant:'||r.nspname||'.'||r.relname||':'||x.grantee::regrole::text||':'||x.privilege_type,to_jsonb(x.is_grantable)
 from relations r cross join lateral aclexplode(coalesce(r.relacl,acldefault('r',r.relowner))) x
 where x.grantee=0 or x.grantee in(select oid from pg_roles where rolname in('anon','authenticated','service_role'))
 union all select 'column_grant:'||r.nspname||'.'||r.relname||'.'||a.attname||':'||x.grantee::regrole::text||':'||x.privilege_type,to_jsonb(x.is_grantable)
 from relations r join pg_attribute a on a.attrelid=r.oid and a.attnum>0 and not a.attisdropped
 cross join lateral aclexplode(a.attacl) x
 where x.grantee=0 or x.grantee in(select oid from pg_roles where rolname in('anon','authenticated','service_role'))
) select coalesce(jsonb_object_agg(key,value),'{}'::jsonb) as snapshot from objects`;

export async function referenceCatalogs() {
  const manifest = JSON.parse(await readFile(new URL("supabase/migration-manifest.json", root), "utf8"));
  assert.equal(manifest.migrations.length, 12, "Re-review baseline/candidate boundaries before changing this tool");
  const db = new PGlite();
  const snapshots = {};
  try {
    await db.exec(await readFile(new URL("supabase/tests/rbac/postgres-auth-fixture.sql", root), "utf8"));
    for (const [index, entry] of manifest.migrations.entries()) {
      const sql = await readFile(new URL(`supabase/migrations/${entry.file}`, root), "utf8");
      assert.equal(createHash("sha256").update(sql).digest("hex"), entry.sha256, `Changed migration: ${entry.file}`);
      await db.exec(sql);
      if (index >= 6)
        snapshots[
          ["baseline", "operational", "evidence_only", "combined_before_binding", "before_intake", "candidate"][
            index - 6
          ]
        ] = (await db.query(catalogSql)).rows[0].snapshot;
    }
    // Production may already have the later master-data timestamp, without the
    // two older-timestamp candidate migrations. Never replay that installed DDL.
    const production = new PGlite();
    try {
      await production.exec(await readFile(new URL("supabase/tests/rbac/postgres-auth-fixture.sql", root), "utf8"));
      for (const entry of manifest.migrations.filter((_, i) => i < 7 || i === 9))
        await production.exec(await readFile(new URL(`supabase/migrations/${entry.file}`, root), "utf8"));
      snapshots.production = (await production.query(catalogSql)).rows[0].snapshot;
    } finally {
      await production.close();
    }
    return { manifest, snapshots };
  } finally {
    await db.close();
  }
}
const literal = (value) => `'${JSON.stringify(value).replaceAll("'", "''")}'::jsonb`;
export function schemaComparison(snapshots) {
  return `with actual as (${catalogSql}), expected(label,snapshot) as (
 values ('baseline',${literal(snapshots.baseline)}),('operational',${literal(snapshots.operational)}),('evidence_only',${literal(snapshots.evidence_only)}),('production',${literal(snapshots.production)}),('combined_before_binding',${literal(snapshots.combined_before_binding)}),('before_intake',${literal(snapshots.before_intake)}),('candidate',${literal(snapshots.candidate)})
), differences as (
 select e.label,k.key from expected e cross join actual a
 cross join lateral (select jsonb_object_keys(e.snapshot) as key union select jsonb_object_keys(a.snapshot)) k
 where (e.snapshot->k.key) is distinct from (a.snapshot->k.key)
) select jsonb_build_object('scope','catalog_only_not_live_acceptance',
 'server_version',current_setting('server_version'),'read_only',current_setting('transaction_read_only'),
 'matches',coalesce((select jsonb_agg(label order by label) from expected e where not exists(select 1 from differences d where d.label=e.label)),'[]'::jsonb),
 'differences',coalesce((select jsonb_agg(jsonb_build_object('target',label,'key',key) order by label,key) from differences),'[]'::jsonb)) as gh_os_evidence_schema`;
}
export const stageSql = `select jsonb_build_object('scope','configuration_only_not_approved',
 'stages',coalesce((select jsonb_agg(jsonb_build_object('org',organization_id,'id',id,'code',code,'label',label,'active',active,'outcome',outcome,'position',position,
 'guard_phase',case when outcome='won' then 'won' when lower(code) in('proposal','proposal_sent','offer_sent','offer','decision') then 'proposal' when code in('approved','contacted','qualified','discovery','solution','lost') then 'not_commercial_phase' else 'MANUAL_MAPPING_REQUIRED' end) order by organization_id,position) from public.sales_pipeline_stages),'[]'::jsonb),
 'edges',coalesce((select jsonb_agg(jsonb_build_object('org',organization_id,'from',from_stage_id,'to',to_stage_id) order by organization_id,from_stage_id,to_stage_id) from public.sales_stage_transitions),'[]'::jsonb)) as gh_os_evidence_stages`;
export const stageIssuesSql = `with expected(code,outcome) as (
 values('approved','open'),('contacted','open'),('discovery','open'),('proposal','open'),('won','won'),('lost','lost')
), edges(src,dst) as (values('approved','contacted'),('contacted','discovery'),('discovery','proposal'),('proposal','won'),
 ('approved','lost'),('contacted','lost'),('discovery','lost'),('proposal','lost')),
 issues as (
 select o.id as org,'MISSING_OR_WRONG_STAGE:'||e.code as reason from public.organizations o cross join expected e
 where o.active and not exists(select 1 from public.sales_pipeline_stages s where s.organization_id=o.id and s.code=e.code and s.outcome=e.outcome and s.active)
 union all select s.organization_id,'NONCANONICAL_STAGE:'||s.code from public.sales_pipeline_stages s
 where s.active and not exists(select 1 from expected e where e.code=s.code)
 union all select t.organization_id,'UNEXPECTED_EDGE:'||a.code||'->'||b.code from public.sales_stage_transitions t
 join public.sales_pipeline_stages a on(a.organization_id,a.id)=(t.organization_id,t.from_stage_id)
 join public.sales_pipeline_stages b on(b.organization_id,b.id)=(t.organization_id,t.to_stage_id)
 where not exists(select 1 from edges e where e.src=a.code and e.dst=b.code)
 union all select o.id,'MISSING_EDGE:'||e.src||'->'||e.dst from public.organizations o cross join edges e
 where o.active and not exists(select 1 from public.sales_stage_transitions t
 join public.sales_pipeline_stages a on(a.organization_id,a.id)=(t.organization_id,t.from_stage_id)
 join public.sales_pipeline_stages b on(b.organization_id,b.id)=(t.organization_id,t.to_stage_id)
 where t.organization_id=o.id and a.code=e.src and b.code=e.dst and a.active and b.active)
) select coalesce(jsonb_agg(jsonb_build_object('org',org,'reason',reason) order by org,reason),'[]'::jsonb) as gh_os_stage_reconciliation from issues`;
export const permissionSql = `select coalesce(jsonb_agg(jsonb_build_object('role',role_code,'permission',permission_code) order by role_code,permission_code),'[]'::jsonb) as gh_os_role_permissions from public.role_permissions`;
export const capabilitySql = `with capabilities as (
 select o.id as org,m.profile_id,array_agg(distinct rp.permission_code) as permissions
 from public.organizations o join public.memberships m on m.organization_id=o.id and m.status='active'
 left join public.membership_roles mr on(mr.organization_id,mr.profile_id)=(m.organization_id,m.profile_id)
 left join public.role_permissions rp on rp.role_code=mr.role_code where o.active group by o.id,m.profile_id
) select coalesce(jsonb_agg(jsonb_build_object('org',org,'active_members',members,'inspectors',inspectors,'verifiers',verifiers,'production_responsibles',owners,
 'separation_of_duties',case when inspectors>=2 and verifiers>=1 then 'RECORD_LEVEL_CHECK_STILL_REQUIRED' else 'INSUFFICIENT_CAPACITY' end) order by org),'[]'::jsonb) as gh_os_evidence_capacity
 from (select org,count(*) as members,count(*) filter(where 'management.write'=any(permissions)) as inspectors,
 count(*) filter(where 'management.write'=any(permissions) and 'sales.read'=any(permissions)) as verifiers,
 count(*) filter(where 'production.read'=any(permissions)) as owners from capabilities group by org) c`;
export function readinessSql(reference) {
  return `-- Generated OFFLINE from reviewed local migrations; NOT a live audit result.
-- Run ONLY as authorized read-only operator in canonical project twrpjexrsicaifnleewa.
-- Database name alone cannot prove the Supabase project ref: verify connection separately.
-- No migrations, source registration, business row writes, role or configuration changes.
begin transaction isolation level repeatable read read only;
set local statement_timeout='30s';
set local lock_timeout='2s';
select version,name,cardinality(statements) as recorded_statement_count
from supabase_migrations.schema_migrations order by version;
-- Ledger presence/names are not byte equality; compare stored SQL privately if needed.
-- Expected local hashes (no assumption they are deployed): ${JSON.stringify(reference.manifest.migrations)}
${schemaComparison(reference.snapshots)};
${stageSql};
${stageIssuesSql};
${permissionSql};
${capabilitySql};
rollback;
`;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assert.equal(
    process.argv.length,
    3,
    "Usage: node scripts/crm-evidence-readiness.mjs /local/output.sql (no connection accepted)",
  );
  const reference = await referenceCatalogs();
  await writeFile(resolve(process.argv[2]), readinessSql(reference), { flag: "wx", mode: 0o600 });
  console.log("Prepared read-only SQL locally. No remote connection, production PASS or activation authorization.");
}
