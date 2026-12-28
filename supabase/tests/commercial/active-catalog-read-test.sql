begin;
create function pg_temp.active_assert(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; raise notice 'PASS: %',label; end $$;
set local role authenticated;
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select set_config('test.cat.one',public.gh_commercial_catalog('20000000-0000-4000-8000-000000000001','active_test',1,'Synthetic terms','[{"code":"SYN","name":"Synthetic","unit":"kpl","net_unit_cents":100,"tax_basis_points":2550}]')::text,true);
select public.gh_commercial_release('20000000-0000-4000-8000-000000000001',current_setting('test.cat.one')::uuid);
select set_config('test.cat.two',public.gh_commercial_catalog('20000000-0000-4000-8000-000000000001','active_test',2,'Synthetic new terms','[{"code":"SYN","name":"Synthetic","unit":"kpl","net_unit_cents":200,"tax_basis_points":2550}]')::text,true);
select pg_temp.active_assert(public.gh_commercial_active_catalog_ids('20000000-0000-4000-8000-000000000001') @> jsonb_build_array(jsonb_build_object('catalog_id',current_setting('test.cat.one')::uuid,'code','active_test','version',1)),'draft never appears as active');
select public.gh_commercial_release('20000000-0000-4000-8000-000000000001',current_setting('test.cat.two')::uuid);
select pg_temp.active_assert(public.gh_commercial_active_catalog_ids('20000000-0000-4000-8000-000000000001') @> jsonb_build_array(jsonb_build_object('catalog_id',current_setting('test.cat.two')::uuid,'code','active_test','version',2)),'new approved version appears');
select pg_temp.active_assert(not(public.gh_commercial_active_catalog_ids('20000000-0000-4000-8000-000000000001') @> jsonb_build_array(jsonb_build_object('catalog_id',current_setting('test.cat.one')::uuid))),'historical version not active');
select pg_temp.active_assert(public.gh_commercial_active_catalog_ids('20000000-0000-4000-8000-000000000002')='[]'::jsonb,'cross-tenant catalog pointer denied');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select pg_temp.active_assert(public.gh_commercial_active_catalog_ids('20000000-0000-4000-8000-000000000001')='[]'::jsonb,'technical role cannot read commercial pointer');
reset role;
rollback;
