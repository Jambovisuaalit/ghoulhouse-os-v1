-- Run as the disposable DB owner, NEVER production. Assertions execute as actual API roles.
begin;
create function pg_temp.assert_true(condition boolean, label text) returns void language plpgsql as $$
begin
 if condition is distinct from true then raise exception 'FAIL: %',label; end if;
 raise notice 'PASS: %',label;
end;
$$;
create function pg_temp.expect_denied(statement text, label text) returns void language plpgsql as $$
begin
 begin
   execute statement;
 exception when insufficient_privilege then
   raise notice 'PASS: %',label;
   return;
 end;
 raise exception 'FAIL: % (unexpected success)',label;
end;
$$;
create function pg_temp.uid(n integer) returns uuid language sql immutable as $$
 select ('00000000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid;
$$;
insert into auth.users(id,email)
 select pg_temp.uid(n),'rbac-test-'||n||'@example.invalid' from generate_series(1,10)n;
insert into public.profiles(id,display_name) select pg_temp.uid(n),'Test '||n from generate_series(1,10)n;
insert into public.organizations(id,name) values (pg_temp.uid(101),'Org A'),(pg_temp.uid(102),'Org B');
insert into public.memberships(organization_id,profile_id)
 select pg_temp.uid(101),pg_temp.uid(n) from generate_series(1,8)n;
insert into public.memberships(organization_id,profile_id)
 values(pg_temp.uid(102),pg_temp.uid(9)),(pg_temp.uid(102),pg_temp.uid(2));
insert into public.membership_roles(organization_id,profile_id,role_code)
 select pg_temp.uid(101),pg_temp.uid(n),r
 from (values (1,'management'),(2,'sales'),(3,'accounts'),(4,'production'),(5,'finance'),(6,'hr'),(7,'technical_admin')) s(n,r);
insert into public.membership_roles(organization_id,profile_id,role_code)
 values(pg_temp.uid(102),pg_temp.uid(9),'management'),(pg_temp.uid(102),pg_temp.uid(2),'finance');
select pg_temp.assert_true((select count(*)=8 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relrowsecurity and c.relname in ('organizations','profiles','memberships','roles','permissions','role_permissions','membership_roles','audit_logs')), 'RLS on all eight tables');

set local role anon;
do $$
declare t text;
begin
 foreach t in array array['organizations','profiles','memberships','roles','permissions','role_permissions','membership_roles','audit_logs'] loop
   perform pg_temp.expect_denied(format('select * from public.%I',t),'anon SELECT '||t);
   perform pg_temp.expect_denied(format('delete from public.%I',t),'anon DELETE '||t);
 end loop;
end;
$$;
select pg_temp.expect_denied('select public.gh_has_permission(pg_temp.uid(101),''finance.read'')','anon RPC denied');
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
select set_config('request.jwt.claim.sub',pg_temp.uid(2)::text,true);
select pg_temp.assert_true(public.gh_has_permission(pg_temp.uid(101),'sales.read'),'sales own org read');
select pg_temp.assert_true(public.gh_has_permission(pg_temp.uid(101),'sales.create'),'sales own org create');
select pg_temp.assert_true(public.gh_has_permission(pg_temp.uid(101),'sales.update'),'sales own org update');
select pg_temp.assert_true(not public.gh_has_permission(pg_temp.uid(101),'sales.delete'),'ungranted delete denied');
select pg_temp.assert_true(not public.gh_has_permission(pg_temp.uid(101),'finance.read'),'sales cannot read own org finance');
select pg_temp.assert_true(public.gh_has_permission(pg_temp.uid(102),'finance.read'),'multi-membership role scoped to B');
select pg_temp.assert_true(not public.gh_has_permission(pg_temp.uid(102),'sales.read'),'role in A not inherited in B');
select pg_temp.assert_true(not public.gh_has_permission(pg_temp.uid(101),'*'),'wildcard denied');
select pg_temp.assert_true(not public.gh_has_permission(null,'sales.read'),'null org denied');
select pg_temp.assert_true((select count(*)=1 from public.profiles),'profile self only');
with updated as (update public.profiles set display_name='Changed' where id=pg_temp.uid(2) returning id)
 select pg_temp.assert_true((select count(*)=1 from updated),'own profile display name update');
with updated as (update public.profiles set display_name='Forbidden' where id=pg_temp.uid(5) returning id)
 select pg_temp.assert_true((select count(*)=0 from updated),'other profile update denied by RLS');
select pg_temp.expect_denied('update public.profiles set id=pg_temp.uid(5) where id=pg_temp.uid(2)','profile identity update denied');
select pg_temp.expect_denied('insert into public.profiles(id,display_name) values(pg_temp.uid(10),''x'')','profile insert denied');
select pg_temp.expect_denied('delete from public.profiles where id=pg_temp.uid(2)','profile delete denied');
select pg_temp.assert_true((select count(*)=2 from public.memberships),'sales sees own memberships only');
select pg_temp.assert_true((select count(*)=2 from public.membership_roles),'sales sees own assignments only');
select pg_temp.assert_true((select count(*)=0 from public.audit_logs),'sales audit denied');
select pg_temp.expect_denied('insert into public.membership_roles(organization_id,profile_id,role_code) values(pg_temp.uid(101),pg_temp.uid(2),''finance'')','self escalation denied');
select pg_temp.expect_denied('update public.membership_roles set role_code=''finance''','role update denied');
select pg_temp.expect_denied('delete from public.membership_roles','role delete denied');
select pg_temp.expect_denied('insert into public.memberships(organization_id,profile_id) values(pg_temp.uid(102),pg_temp.uid(3))','cross-tenant join denied');
select pg_temp.expect_denied('update public.memberships set status=''active''','membership update denied');
select pg_temp.expect_denied('delete from public.memberships','membership delete denied');
select pg_temp.expect_denied('insert into public.organizations(name) values(''Forbidden'')','org create denied');
select pg_temp.expect_denied('update public.organizations set name=''Forbidden''','org update denied');
select pg_temp.expect_denied('delete from public.organizations','org delete denied');
select pg_temp.expect_denied('insert into public.role_permissions values(''sales'',''finance.read'')','catalog escalation denied');
select pg_temp.expect_denied('update public.roles set label=''Forbidden''','role catalog update denied');
select pg_temp.expect_denied('delete from public.permissions','permission catalog delete denied');
select pg_temp.expect_denied('insert into public.audit_logs(organization_id,event) values(pg_temp.uid(101),''fake'')','audit forgery denied');
select pg_temp.expect_denied('update public.audit_logs set event=''fake''','audit update denied');
select pg_temp.expect_denied('delete from public.audit_logs','audit delete denied');
select pg_temp.expect_denied('truncate public.audit_logs','audit truncate denied');
select pg_temp.expect_denied('select gh_private.audit_access_change()','audit function direct execution denied');
-- All seven role templates.
do $$
declare rec record; other text;
begin
 for rec in select * from (values (1,'management.read'),(2,'sales.read'),(3,'accounts.read'),
 (4,'production.read'),(5,'finance.read'),(6,'hr.read'),(7,'technical.read')) as s(n,p) loop
   perform set_config('request.jwt.claim.sub',pg_temp.uid(rec.n)::text,true);
   perform pg_temp.assert_true(public.gh_has_permission(pg_temp.uid(101),rec.p),'role allowed '||rec.p);
   for other in select x from unnest(array['management.read','sales.read','accounts.read','production.read','finance.read','hr.read','technical.read']) x where x<>rec.p loop
     perform pg_temp.assert_true(not public.gh_has_permission(pg_temp.uid(101),other),'role '||rec.p||' denies '||other);
   end loop;
 end loop;
end;
$$;
select set_config('request.jwt.claim.sub',pg_temp.uid(7)::text,true);
select pg_temp.assert_true(not public.gh_has_permission(pg_temp.uid(101),'finance.read'),'technical excludes finance');
select pg_temp.assert_true(not public.gh_has_permission(pg_temp.uid(101),'hr.read'),'technical excludes HR');
select pg_temp.assert_true((select count(*)=1 from public.organizations),'technical cross-org read denied');
select set_config('request.jwt.claim.sub',pg_temp.uid(1)::text,true);
select pg_temp.assert_true((select count(*)=8 from public.memberships),'management sees A members only');
select pg_temp.assert_true((select count(*)>0 from public.audit_logs),'management sees audit');
select pg_temp.assert_true((select count(*)=0 from public.audit_logs where organization_id=pg_temp.uid(102)),'management cross-org audit denied');
select pg_temp.expect_denied('insert into public.membership_roles values(pg_temp.uid(101),pg_temp.uid(1),''hr'',now())','management self-grant denied');
select set_config('request.jwt.claim.sub',pg_temp.uid(8)::text,true);
select pg_temp.assert_true(not public.gh_has_permission(pg_temp.uid(101),'sales.read'),'member without role denied');
select set_config('request.jwt.claim.sub',pg_temp.uid(10)::text,true);
select pg_temp.assert_true((select count(*)=0 from public.organizations),'non-member org read denied');
select set_config('request.jwt.claim.sub',pg_temp.uid(2)::text,true);
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
select pg_temp.assert_true(not public.gh_has_permission(pg_temp.uid(101),'sales.read'),'anonymous auth user denied');
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
select set_config('request.jwt.claim.sub','',true);
select pg_temp.assert_true(not public.gh_has_permission(pg_temp.uid(101),'sales.read'),'missing identity denied');
reset role;
-- Operator changes role/membership; same test transaction sees changes immediately.
delete from public.membership_roles where organization_id=pg_temp.uid(101) and profile_id=pg_temp.uid(2) and role_code='sales';
select pg_temp.assert_true(exists(select 1 from public.audit_logs where event='membership_roles.delete' and subject_id=pg_temp.uid(2) and role_code='sales'),'role revoke audited');
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.uid(2)::text,true);
select pg_temp.assert_true(not public.gh_has_permission(pg_temp.uid(101),'sales.read'),'role revocation effective immediately');
reset role;
select set_config('request.jwt.claim.sub','',true);
insert into public.membership_roles(organization_id,profile_id,role_code) values(pg_temp.uid(101),pg_temp.uid(2),'sales');
select pg_temp.assert_true(exists(select 1 from public.audit_logs where event='membership_roles.insert' and subject_id=pg_temp.uid(2) and role_code='sales'),'role grant audited');
update public.memberships set status='suspended' where organization_id=pg_temp.uid(101) and profile_id=pg_temp.uid(2);
select pg_temp.assert_true(exists(select 1 from public.audit_logs where event='memberships.update' and subject_id=pg_temp.uid(2) and new_state='suspended'),'suspension audited');
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.uid(2)::text,true);
select pg_temp.assert_true(not public.gh_has_permission(pg_temp.uid(101),'sales.read'),'suspended member denied');
select pg_temp.assert_true(public.gh_has_permission(pg_temp.uid(102),'finance.read'),'B remains authorized');
reset role;
select set_config('request.jwt.claim.sub','',true);
update public.organizations set active=false where id=pg_temp.uid(102);
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.uid(2)::text,true);
select pg_temp.assert_true(not public.gh_has_permission(pg_temp.uid(102),'finance.read'),'deactivated org denied');
reset role;
select set_config('request.jwt.claim.sub','',true);
rollback;
