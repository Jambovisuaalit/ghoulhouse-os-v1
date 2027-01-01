-- Disposable database only. Verify least-disclosure RPC for existing synthetic tenants.
begin;
create function pg_temp.registry_assert(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'FAIL: %',label; end if;
  raise notice 'PASS: %',label;
end $$;
update public.profiles set display_name='Registry test seller A' where id='10000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select pg_temp.registry_assert(public.gh_crm_company_owner_labels('20000000-0000-4000-8000-000000000001', array['30000000-0000-4000-8000-000000000001']::uuid[]) = '[{"company_id":"30000000-0000-4000-8000-000000000001","display_name":"Registry test seller A"}]'::jsonb, 'authorized CRM reader sees assigned colleague name only');
-- Reviewer A has both sales and management in the upgrade fixture.
select pg_temp.registry_assert(
  (select display_name from public.profiles where id='10000000-0000-4000-8000-000000000001') = 'Registry test seller A',
  'management sees active colleague name');
select pg_temp.registry_assert(
  (select array_agg(id order by id) from public.profiles) = array[
    '10000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000004'
  ]::uuid[], 'only active A profiles, excluding B and suspended A');
with changed as (
  update public.profiles set display_name='Forbidden' where id='10000000-0000-4000-8000-000000000001' returning id
)
select pg_temp.registry_assert(not exists (select from changed), 'directory cannot edit colleague');
with changed as (
  update public.profiles set display_name='Self edit' where id=auth.uid() returning id
)
select pg_temp.registry_assert((select count(*)=1 from changed), 'self display name remains editable');
select pg_temp.registry_assert(public.gh_crm_company_owner_labels('20000000-0000-4000-8000-000000000001', array['30000000-0000-4000-8000-000000000002']::uuid[]) = '[]'::jsonb, 'foreign company omitted under own org');
select pg_temp.registry_assert(public.gh_crm_company_owner_labels('20000000-0000-4000-8000-000000000002', array['30000000-0000-4000-8000-000000000002']::uuid[]) = '[]'::jsonb, 'foreign organization denied');
select pg_temp.registry_assert(public.gh_crm_company_owner_labels('20000000-0000-4000-8000-000000000001', array_fill('30000000-0000-4000-8000-000000000001'::uuid,array[51])) = '[]'::jsonb, 'owner projection bounded to 50 requested companies');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select pg_temp.registry_assert(public.gh_crm_company_owner_labels('20000000-0000-4000-8000-000000000001', array['30000000-0000-4000-8000-000000000001']::uuid[]) = '[]'::jsonb, 'technical role without sales.read denied');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
select pg_temp.registry_assert(public.gh_crm_company_owner_labels('20000000-0000-4000-8000-000000000001', array['30000000-0000-4000-8000-000000000001']::uuid[]) = '[]'::jsonb, 'suspended member denied');
reset role;
select pg_temp.registry_assert(not has_function_privilege('anon','public.gh_crm_company_owner_labels(uuid,uuid[])','EXECUTE') and not has_function_privilege('anon','gh_private.crm_company_owner_labels(uuid,uuid[])','EXECUTE'), 'anonymous execution denied');
select pg_temp.registry_assert(
  not has_any_column_privilege('anon','public.profiles','SELECT')
  and not has_any_column_privilege('anon','public.profiles','UPDATE'), 'anon has no profile read or update grant');

-- Retain management while suspending the reader. Sales-only would mask this regression.
insert into public.membership_roles(organization_id,profile_id,role_code)
values ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005','management');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
select pg_temp.registry_assert((select array_agg(id) from public.profiles)=array[auth.uid()],
  'suspended management retains self only');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select pg_temp.registry_assert((select array_agg(id) from public.profiles)=array[auth.uid()],
  'sales alone sees self only');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
select pg_temp.registry_assert(not exists (select from public.profiles), 'anonymous JWT hides even own profile');
with changed as (
  update public.profiles set display_name='Forbidden' where id=auth.uid() returning id
)
select pg_temp.registry_assert(not exists (select from changed), 'anonymous JWT cannot edit self');
reset role;
rollback;
