begin;
create function pg_temp.q_assert(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; raise notice 'PASS: %',label; end $$;
create function pg_temp.q_denied(stmt text,label text) returns void language plpgsql as $$
begin begin execute stmt; exception when insufficient_privilege or check_violation then raise notice 'PASS: %',label; return; end; raise exception 'FAIL: %',label;end $$;
insert into public.sales_pipeline_stages(id,organization_id,code,label,position) values('50000000-0000-4000-8000-000000000099','20000000-0000-4000-8000-000000000001','queue_fixture','Synthetic stage',1);
set local role authenticated;
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
update public.crm_companies set assigned_to=null where id='30000000-0000-4000-8000-000000000001';
select pg_temp.q_denied($s$update public.crm_companies set assigned_to='10000000-0000-4000-8000-000000000002' where id='30000000-0000-4000-8000-000000000001'$s$,'seller cannot assign another person');
select pg_temp.q_assert((select count(*)=0 from public.crm_personal_sales_queue),'unapproved and unassigned companies not queued');
insert into public.prospect_research(organization_id,prospect_id,source_url,finding) select organization_id,id,'https://example.invalid/queue','Synthetic' from public.prospects where company_id='30000000-0000-4000-8000-000000000001';
insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note) select r.organization_id,r.prospect_id,r.id,c,'confirmed','Synthetic confirmed' from public.prospect_research r cross join unnest(array['industry','region','employee_count','project_value','decision_maker']) c;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select pg_temp.q_denied($s$update public.crm_companies set assigned_to='10000000-0000-4000-8000-000000000001' where id='30000000-0000-4000-8000-000000000001'$s$,'manager cannot allocate before review');
update public.crm_companies set customer_check='clear',contact_check='clear',marketing_check='clear' where id='30000000-0000-4000-8000-000000000001';
insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) select organization_id,id,'OK','Synthetic authorized' from public.prospects where company_id='30000000-0000-4000-8000-000000000001';
select pg_temp.q_denied($s$update public.crm_companies set assigned_to='10000000-0000-4000-8000-000000000004' where id='30000000-0000-4000-8000-000000000001'$s$,'non-sales member cannot be allocated');
update public.crm_companies set assigned_to='10000000-0000-4000-8000-000000000001' where id='30000000-0000-4000-8000-000000000001';
select pg_temp.q_assert((select count(*)=0 from public.crm_personal_sales_queue),'manager does not see another seller personal queue');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select pg_temp.q_assert((select count(*)=1 from public.crm_personal_sales_queue),'approved company allocated to seller becomes visible');
insert into public.sales_opportunities(organization_id,company_id,prospect_id,stage_id,title,next_action)
 select organization_id,company_id,id,'50000000-0000-4000-8000-000000000099','Synthetic opportunity','Synthetic action' from public.prospects where company_id='30000000-0000-4000-8000-000000000001';
select pg_temp.q_assert(jsonb_array_length(public.gh_crm_opportunity_owner_labels('20000000-0000-4000-8000-000000000001',array(select id from public.sales_opportunities)))=1,'opportunity owner labels current tenant');
select pg_temp.q_assert(public.gh_crm_opportunity_owner_labels('20000000-0000-4000-8000-000000000002',array(select id from public.sales_opportunities))='[]'::jsonb,'opportunity owner labels foreign tenant denied');

update public.crm_companies set assigned_to=null where id='30000000-0000-4000-8000-000000000001';
reset role;
select set_config('request.jwt.claim.sub','',true);
update public.crm_companies set assigned_to='10000000-0000-4000-8000-000000000001' where id='30000000-0000-4000-8000-000000000001';
select pg_temp.q_assert((select assigned_to='10000000-0000-4000-8000-000000000001' from public.crm_companies where id='30000000-0000-4000-8000-000000000001'),'actual owner operator can allocate without impersonation');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
insert into public.suppression_list(organization_id,company_id,reason) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Synthetic optout');
select pg_temp.q_assert((select count(*)=0 from public.crm_personal_sales_queue),'suppression immediately removes from personal queue');
reset role;
rollback;
