-- Additive acceptance tests after all six versions. Synthetic tenants only.
begin;
create function pg_temp.cm_assert(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; raise notice 'PASS: %',label; end $$;
create function pg_temp.cm_denied(stmt text,expected text,label text) returns void language plpgsql as $$
begin begin execute stmt; exception when others then
 if sqlstate<>expected then raise exception 'FAIL: % expected % got % %',label,expected,sqlstate,sqlerrm; end if;
 raise notice 'PASS: %',label;return;end;raise exception 'FAIL: % succeeded',label;end $$;
insert into public.sales_pipeline_stages(id,organization_id,code,label,position) values
 ('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','first','Synthetic initial',1),
 ('50000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','second','Synthetic next',2);
set local role authenticated;
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select pg_temp.cm_assert(not public.gh_crm_ready('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001'),'legacy OK does not count as approved');
select pg_temp.cm_assert((select count(*)=0 from public.crm_contactable_companies),'legacy queue closed');
select pg_temp.cm_denied($s$update public.crm_companies set customer_check='clear' where id='30000000-0000-4000-8000-000000000001'$s$,'42501','seller cannot clear eligibility checks');
select pg_temp.cm_denied($s$update public.crm_companies set status_evidence='self approved' where id='30000000-0000-4000-8000-000000000001'$s$,'42501','seller cannot reapprove legacy OK');
select pg_temp.cm_denied($s$insert into public.crm_companies(organization_id,business_id,name) values('20000000-0000-4000-8000-000000000001','1234567-1','Duplicate')$s$,'23505','unique tenant business ID');
select pg_temp.cm_denied($s$insert into public.crm_companies(organization_id,business_id,name) values('20000000-0000-4000-8000-000000000001','1234567-8','Bad checksum')$s$,'23514','database validates checksum');
insert into public.prospect_research(organization_id,prospect_id,source_url,finding)
 select organization_id,id,'https://example.invalid/source','Synthetic finding' from public.prospects where company_id='30000000-0000-4000-8000-000000000001';
insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note)
 select r.organization_id,r.prospect_id,r.id,c,'confirmed','Synthetic confirmed' from public.prospect_research r
 cross join unnest(array['industry','region','employee_count','project_value','decision_maker']) c;
select pg_temp.cm_denied($s$insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) select organization_id,id,'OK','self' from public.prospects where company_id='30000000-0000-4000-8000-000000000001'$s$,'42501','seller cannot approve via direct table');
select pg_temp.cm_denied($s$insert into public.crm_contact_history(organization_id,company_id,kind,channel,note) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','contact','phone','unapproved')$s$,'23514','direct contact cannot bypass review');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select pg_temp.cm_denied($s$insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) select organization_id,id,'OK','unknown checks' from public.prospects where company_id='30000000-0000-4000-8000-000000000001'$s$,'23514','unknown eligibility cannot approve');
update public.crm_companies set customer_check='clear',contact_check='clear',marketing_check='clear'
 where id='30000000-0000-4000-8000-000000000001';
insert into public.prospect_reviews(organization_id,prospect_id,decision,reason)
 select organization_id,id,'OK','Authorized evidence review' from public.prospects where company_id='30000000-0000-4000-8000-000000000001';
select pg_temp.cm_assert(public.gh_crm_ready('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001'),'explicit manager decision makes company ready');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select pg_temp.cm_denied($s$insert into public.sales_opportunities(organization_id,company_id,prospect_id,stage_id,title) select organization_id,company_id,id,'50000000-0000-4000-8000-000000000001','No next' from public.prospects where company_id='30000000-0000-4000-8000-000000000001'$s$,'23514','active opportunity requires next action');
insert into public.sales_opportunities(organization_id,company_id,prospect_id,stage_id,title,next_action)
 select organization_id,company_id,id,'50000000-0000-4000-8000-000000000001','Synthetic opportunity','Prepare approved contact' from public.prospects where company_id='30000000-0000-4000-8000-000000000001';
select pg_temp.cm_assert((select count(*)=1 from public.crm_active_opportunities),'approved opportunity visible in active projection');
select pg_temp.cm_denied($s$update public.sales_opportunities set next_action=' '$s$,'23514','cannot erase next action');
update public.crm_companies set assigned_to=null where id='30000000-0000-4000-8000-000000000001';
select pg_temp.cm_assert((select count(*)=0 from public.crm_active_opportunities),'released owner removed from active queue');
update public.crm_companies set assigned_to=auth.uid() where id='30000000-0000-4000-8000-000000000001';
select pg_temp.cm_assert((select count(*)=1 from public.crm_active_opportunities),'self owned queue restored with unchanged approval');

select pg_temp.cm_denied($s$update public.sales_opportunities set stage_id='50000000-0000-4000-8000-000000000002'$s$,'23514','unconfigured transition fails closed');
reset role;
insert into public.sales_stage_transitions values('20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000002');
set local role authenticated;
update public.sales_opportunities set stage_id='50000000-0000-4000-8000-000000000002';
select pg_temp.cm_assert((select count(*)=1 from public.company_events where resource='sales_opportunities' and operation='UPDATE' and old_state->>'stage_id'='50000000-0000-4000-8000-000000000001' and new_state->>'stage_id'='50000000-0000-4000-8000-000000000002'),'stage transition audit preserved');
insert into public.sales_tasks(organization_id,prospect_id,opportunity_id,title)
 select organization_id,prospect_id,id,'Synthetic next task' from public.sales_opportunities;
select pg_temp.cm_assert((select count(*)=1 from public.company_events where resource='sales_tasks'),'task event appended');
update public.crm_companies set municipality='Changed fact' where id='30000000-0000-4000-8000-000000000001';
select pg_temp.cm_assert((select count(*)=0 from public.crm_active_opportunities),'company fact edit invalidates old approval');
select pg_temp.cm_denied($s$update public.sales_opportunities set title='Bypass'$s$,'23514','update cannot bypass stale review');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
insert into public.prospect_reviews(organization_id,prospect_id,decision,reason)
 select organization_id,id,'OK','Revalidated company revision' from public.prospects where company_id='30000000-0000-4000-8000-000000000001';
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note)
 select organization_id,prospect_id,id,'region','confirmed','New evidence needs fresh approval' from public.prospect_research;
select pg_temp.cm_assert((select count(*)=0 from public.crm_contactable_companies),'new confirmation invalidates prior review too');
select pg_temp.cm_denied($s$delete from public.company_events$s$,'42501','audit deletion unavailable');
select pg_temp.cm_denied($s$update public.company_events set operation='fake'$s$,'42501','audit update unavailable');
select pg_temp.cm_denied($s$insert into public.company_events(organization_id,company_id,record_id,resource,operation,new_state) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',gen_random_uuid(),'fake','INSERT','{}')$s$,'42501','audit forgery unavailable');
select pg_temp.cm_assert((select count(*)=0 from public.company_events where organization_id='20000000-0000-4000-8000-000000000002'),'tenant events isolated');
insert into public.suppression_list(organization_id,company_id,reason) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Synthetic opt out');
select pg_temp.cm_assert((select count(*)=0 from public.crm_active_opportunities),'optout immediately disappears from active projection');
select pg_temp.cm_denied($s$insert into public.crm_contact_history(organization_id,company_id,kind,channel,note) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','followup','email','blocked')$s$,'23514','optout blocks direct followup');
select pg_temp.cm_denied($s$delete from public.suppression_list$s$,'42501','seller cannot remove suppression');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select pg_temp.cm_assert((select count(*)=0 from public.company_events),'technical role cannot read sales events');
select pg_temp.cm_assert(not public.gh_crm_ready('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001'),'technical role no eligibility disclosure');
reset role;
set local role anon;
select pg_temp.cm_denied($s$select * from public.company_events$s$,'42501','anonymous no event grant');
reset role;
rollback;
