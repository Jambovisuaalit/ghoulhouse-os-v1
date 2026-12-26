-- Disposable candidate PostgreSQL only. Not a migration; no real users or business records.
begin;
create function pg_temp.eu_assert(condition boolean, label text) returns void language plpgsql as $$
begin
  if condition is distinct from true then raise exception 'FAIL: %',label; end if;
  raise notice 'PASS: %',label;
end;
$$;
create function pg_temp.eu_uid(n integer) returns uuid language sql immutable as $$
 select ('00000000-0000-4000-9000-' || lpad(n::text,12,'0'))::uuid;
$$;
insert into auth.users(id,email)
 select pg_temp.eu_uid(n),'eu-fixture-'||n||'@example.invalid' from generate_series(1,7)n;
insert into public.profiles(id,display_name)
 select pg_temp.eu_uid(n),'Synthetic EU fixture' from generate_series(1,7)n;
insert into public.organizations(id,name) values(pg_temp.eu_uid(101),'Tenant A'),(pg_temp.eu_uid(102),'Tenant B');
insert into public.memberships(organization_id,profile_id)
 select pg_temp.eu_uid(101),pg_temp.eu_uid(n) from generate_series(1,7)n;
insert into public.membership_roles(organization_id,profile_id,role_code)
 select pg_temp.eu_uid(101),pg_temp.eu_uid(n),code
 from (values(1,'management'),(2,'sales'),(3,'accounts'),(4,'production'),(5,'finance'),(6,'hr'),(7,'technical_admin')) r(n,code);

-- Capture immutable expected catalog as operator, then execute predicates as real application role.
create temp table eu_expected as select r.code as role_code,p.code as permission_code,
 exists(select 1 from public.role_permissions rp where rp.role_code=r.code and rp.permission_code=p.code) as allowed
 from public.roles r cross join public.permissions p;
grant select on eu_expected to authenticated;
set local role authenticated;
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
do $$
declare r record; p record; t text; s text;
begin
 for r in select * from (values(1,'management'),(2,'sales'),(3,'accounts'),(4,'production'),(5,'finance'),(6,'hr'),(7,'technical_admin')) roles(n,code) loop
   perform set_config('request.jwt.claim.sub',pg_temp.eu_uid(r.n)::text,true);
   for p in select * from eu_expected where role_code=r.code loop
     perform pg_temp.eu_assert(public.gh_has_permission(pg_temp.eu_uid(101),p.permission_code)=p.allowed,'own tenant exact permission matrix '||r.code||' '||p.permission_code);
     perform pg_temp.eu_assert(not public.gh_has_permission(pg_temp.eu_uid(102),p.permission_code),'other tenant denies '||r.code||' '||p.permission_code);
   end loop;
   perform pg_temp.eu_assert((select count(*)=1 from public.organizations),'only member organization visible '||r.code);
   perform pg_temp.eu_assert((select count(*)=0 from public.audit_logs where organization_id=pg_temp.eu_uid(102)),'foreign audit hidden '||r.code);
   perform pg_temp.eu_assert(not public.gh_has_permission(pg_temp.eu_uid(101),'finance.delete'),'no delete permission '||r.code);
   foreach t in array array['organizations','profiles','memberships','roles','permissions','role_permissions','membership_roles','audit_logs'] loop
     foreach s in array array['INSERT','DELETE','TRUNCATE'] loop
       perform pg_temp.eu_assert(not has_table_privilege(current_user,'public.'||t,s),'no client '||s||' grant '||r.code||' '||t);
     end loop;
   end loop;
   begin
     update public.membership_roles set role_code='finance' where profile_id=pg_temp.eu_uid(r.n);
     raise exception 'FAIL: role elevation accepted';
   exception when insufficient_privilege then raise notice 'PASS: role update rejected %',r.code; end;
   begin
     delete from public.audit_logs where organization_id=pg_temp.eu_uid(101);
     raise exception 'FAIL: audit delete accepted';
   exception when insufficient_privilege then raise notice 'PASS: audit delete rejected %',r.code; end;
 end loop;
end;
$$;
reset role;
-- Remove the child grant first so the identity-trigger assertion is not masked by ON DELETE RESTRICT.
delete from public.membership_roles where profile_id=pg_temp.eu_uid(7);
-- Check actual protected writes, FK and tenant membership cannot be silently moved by an operator mistake.
do $$
begin
 begin
   update public.memberships set organization_id=pg_temp.eu_uid(102) where profile_id=pg_temp.eu_uid(7);
   raise exception 'FAIL: membership identity moved';
 exception when raise_exception then
   if sqlerrm='FAIL: membership identity moved' then raise; end if;
   perform pg_temp.eu_assert(sqlerrm='Membership identity is immutable','tenant identity immutability trigger');
 end;
 begin
   insert into public.membership_roles(organization_id,profile_id,role_code) values(pg_temp.eu_uid(102),pg_temp.eu_uid(7),'finance');
   raise exception 'FAIL: role assigned without tenant membership';
 exception when foreign_key_violation then raise notice 'PASS: composite tenant membership FK enforced'; end;
end;
$$;
rollback;
