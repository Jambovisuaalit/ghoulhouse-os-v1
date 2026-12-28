begin;
insert into auth.users(id,email) values ('00000000-0000-4000-8000-000000009001','seller@example.invalid'),('00000000-0000-4000-8000-000000009002','manager@example.invalid');
insert into public.profiles(id,display_name) values ('00000000-0000-4000-8000-000000009001','Seller'),('00000000-0000-4000-8000-000000009002','Manager');
insert into public.organizations(id,name) values ('00000000-0000-4000-8000-000000009101','Test org');
insert into public.memberships(organization_id,profile_id) select '00000000-0000-4000-8000-000000009101',id from public.profiles where id in ('00000000-0000-4000-8000-000000009001','00000000-0000-4000-8000-000000009002');
insert into public.membership_roles(organization_id,profile_id,role_code) select organization_id,profile_id,'sales' from public.memberships where organization_id='00000000-0000-4000-8000-000000009101';
insert into public.membership_roles(organization_id,profile_id,role_code) values ('00000000-0000-4000-8000-000000009101','00000000-0000-4000-8000-000000009002','management');
set local role authenticated;
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000009001',true);
insert into public.crm_companies(organization_id,business_id,name) values ('00000000-0000-4000-8000-000000009101','1234567-1','Synthetic');
do $$ begin
  begin
    update public.crm_companies set status='OK',status_evidence='test' where business_id='1234567-1';
    raise exception 'FAIL seller approval';
  exception when insufficient_privilege then raise notice 'PASS: seller approval denied'; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000009002',true);
update public.crm_companies set status='OK',status_evidence='approved' where business_id='1234567-1';
do $$ begin if not exists(select 1 from public.crm_companies where business_id='1234567-1' and status='OK') then raise exception 'FAIL manager approval'; end if; raise notice 'PASS: manager approval'; end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000009001',true);
update public.crm_companies set status='HOLD',status_evidence='contacted' where business_id='1234567-1';
do $$ begin if not exists(select 1 from public.crm_companies where business_id='1234567-1' and status='HOLD') then raise exception 'FAIL seller HOLD'; end if; raise notice 'PASS: seller HOLD'; end $$;
rollback;