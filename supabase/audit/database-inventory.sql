-- Review before running with an approved read-only database connection.
-- NOT executed against any remote database by this task. No customer/Auth rows read.
-- Does not establish hosting region, billing plan, DPA, backups or GDPR compliance.
begin read only;

select current_database() as database_name, version() as postgres_version;
select extname, extversion from pg_extension order by extname;
select to_regclass('supabase_migrations.schema_migrations') as migration_ledger;

select n.nspname as schema_name,c.relname as table_name,c.relrowsecurity as rls_enabled,
       c.relforcerowsecurity as force_rls,pg_get_userbyid(c.relowner) as object_owner
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','gh_private') and c.relkind in ('r','p','v')
order by n.nspname,c.relname;

select table_schema,table_name,column_name,ordinal_position,data_type,udt_name,is_nullable,column_default
from information_schema.columns
where table_schema in ('public','gh_private')
order by table_schema,table_name,ordinal_position;

select n.nspname as schema_name,c.relname as table_name,k.conname,k.contype,
       pg_get_constraintdef(k.oid,true) as definition
from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','gh_private') order by n.nspname,c.relname,k.conname;

select schemaname,tablename,indexname,indexdef from pg_indexes
where schemaname in ('public','gh_private') order by schemaname,tablename,indexname;

select schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check
from pg_policies where schemaname in ('public','gh_private') order by schemaname,tablename,policyname;

select table_schema,table_name,grantee,privilege_type
from information_schema.role_table_grants
where table_schema in ('public','gh_private') order by table_schema,table_name,grantee,privilege_type;

select table_schema,table_name,column_name,grantee,privilege_type
from information_schema.column_privileges
where table_schema in ('public','gh_private') order by table_schema,table_name,column_name,grantee,privilege_type;

select n.nspname as schema_name,p.proname,pg_get_function_identity_arguments(p.oid) as args,
       pg_get_function_result(p.oid) as returns,p.prosecdef as security_definer,p.proconfig as function_settings,
       pg_get_userbyid(p.proowner) as object_owner
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('public','gh_private') order by n.nspname,p.proname,args;

select trigger_schema,event_object_table,trigger_name,event_manipulation,action_timing,action_statement
from information_schema.triggers where trigger_schema in ('public','gh_private')
order by trigger_schema,event_object_table,trigger_name,event_manipulation;

rollback;
