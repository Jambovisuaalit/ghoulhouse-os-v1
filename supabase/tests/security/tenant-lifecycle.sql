begin;
insert into auth.users(id,email) values ('00000000-0000-4000-8000-000000000001','fixture@example.invalid');
insert into public.organizations(id,name) values ('00000000-0000-4000-8000-000000000011','Fixture A'),('00000000-0000-4000-8000-000000000012','Fixture B');
select gh_private.provision_member('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001','Fixture');
select gh_private.provision_member('00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000001','Fixture');
do $$
begin
 if exists(select 1 from public.memberships where status <> 'suspended') then raise exception 'Provisioning must suspend'; end if;
end $$;
select gh_private.activate_member('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001','management');
select gh_private.activate_member('00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000001','management');
select gh_private.suspend_member('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001');
select gh_private.provision_member('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001','Fixture');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
begin
 if public.gh_has_permission('00000000-0000-4000-8000-000000000011','audit.read') then raise exception 'Suspended tenant access'; end if;
 if not public.gh_has_permission('00000000-0000-4000-8000-000000000012','audit.read') then raise exception 'Other tenant access lost'; end if;
 if exists(select 1 from public.audit_logs where organization_id='00000000-0000-4000-8000-000000000011') then raise exception 'Cross tenant audit leak'; end if;
 if not exists(select 1 from public.audit_logs where organization_id='00000000-0000-4000-8000-000000000012') then raise exception 'Missing authorized audit'; end if;
end $$;
reset role;
do $$
begin
 begin
  delete from public.audit_logs where false;
  raise exception 'Audit delete not blocked';
 exception when insufficient_privilege then null;
 end;
end $$;
rollback;
