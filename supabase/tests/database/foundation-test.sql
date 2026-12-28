-- Disposable database only. All fixture changes roll back.
begin;
create function pg_temp.assert_true(condition boolean, label text) returns void language plpgsql as $$
begin
  if condition is distinct from true then raise exception 'FAIL: %', label; end if;
  raise notice 'PASS: %', label;
end;
$$;

insert into auth.users(id,email) values ('00000000-0000-4000-8000-000000000001','database-test@example.invalid');
insert into public.profiles(id,display_name) values ('00000000-0000-4000-8000-000000000001','Fixture');
insert into public.organizations(id,name) values ('00000000-0000-4000-8000-000000000101','Fixture');
insert into public.memberships(organization_id,profile_id) values ('00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000001');

-- Idempotent provisioning uses the existing composite unique key, never an unscoped key.
insert into public.membership_roles(organization_id,profile_id,role_code) values
 ('00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000001','sales')
 on conflict (organization_id,profile_id,role_code) do nothing;
insert into public.membership_roles(organization_id,profile_id,role_code) values
 ('00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000001','sales')
 on conflict (organization_id,profile_id,role_code) do nothing;
select pg_temp.assert_true((select count(*) = 1 from public.membership_roles),'duplicate grant has one result');
select pg_temp.assert_true((select count(*) = 1 from public.audit_logs where event='membership_roles.insert'),'duplicate grant has one audit event');

do $$
declare original timestamptz; changed timestamptz; creation timestamptz;
begin
  select updated_at,created_at into original,creation from public.profiles limit 1;
  update public.profiles set display_name=display_name;
  perform pg_temp.assert_true((select updated_at=original from public.profiles limit 1),'no-op update preserves modified time');
  perform pg_sleep(0.002);
  update public.profiles set display_name='Changed fixture';
  select updated_at into changed from public.profiles limit 1;
  perform pg_temp.assert_true(changed > original,'real update advances modified time');
  perform pg_temp.assert_true((select created_at=creation from public.profiles limit 1),'real update preserves creation time');
  update public.profiles set updated_at='2000-01-01'::timestamptz;
  perform pg_temp.assert_true((select updated_at=changed from public.profiles limit 1),'caller cannot forge modified time');
  begin
    update public.profiles set created_at='2000-01-01'::timestamptz;
    raise exception 'FAIL: mutable creation time';
  exception when check_violation then raise notice 'PASS: creation time immutable'; end;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
update public.profiles set display_name='Self-service fixture' where id='00000000-0000-4000-8000-000000000001';
select pg_temp.assert_true((select display_name='Self-service fixture' from public.profiles limit 1),'allowed profile update still works through invoker trigger');
do $$
begin
  begin
    update public.profiles set updated_at=now();
    raise exception 'FAIL: caller updated timestamp directly';
  exception when insufficient_privilege then raise notice 'PASS: client timestamp write denied'; end;
end;
$$;
reset role;

-- Existing access-state audit is the state history for the existing foundation, not business workflows.
update public.memberships set status='suspended' where organization_id='00000000-0000-4000-8000-000000000101';
select pg_temp.assert_true(exists(select 1 from public.audit_logs where event='memberships.update' and old_state='active' and new_state='suspended'),'membership state transition recorded');
select pg_temp.assert_true((select count(*)=8 from information_schema.tables where table_schema='public' and table_type='BASE TABLE'),'no speculative business tables');
select pg_temp.assert_true((select count(*)=6 from information_schema.columns where table_schema='public' and column_name='updated_at'),'six updateable tables have modified time');
select pg_temp.assert_true((select count(*)=8 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relrowsecurity and c.relkind='r'),'RLS retained on eight tables');
rollback;
