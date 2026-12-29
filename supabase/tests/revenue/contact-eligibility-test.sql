-- Run only against the isolated fixture, after applying contact candidate.
begin;
create function pg_temp.contact_assert(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; raise notice 'PASS: %',label; end $$;
create function pg_temp.contact_denied(stmt text,label text) returns void language plpgsql as $$
begin begin execute stmt; exception when insufficient_privilege or check_violation then
 raise notice 'PASS: %',label; return; end; raise exception 'FAIL: %',label; end $$;
-- Synthetic company with enough firmographic evidence, optional sales
-- criteria explicitly unknown. Use existing synthetic accounts.
update public.crm_companies set projects_over_3000=false,decision_maker_verified=false
 where id='30000000-0000-4000-8000-000000000001';
update public.crm_contacts set email='office@example.invalid'
 where company_id='30000000-0000-4000-8000-000000000001';
insert into public.sales_pipeline_stages(id,organization_id,code,label,position) values
 ('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','first','Synthetic initial',1);
set local role authenticated;
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select pg_temp.contact_assert(not public.gh_contact_ready('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001'),'legacy OK alone cannot contact');
insert into public.prospect_research(organization_id,prospect_id,source_url,finding)
 select organization_id,id,'https://example.invalid/research','Synthetic verified firmographics and contact route' from public.prospects where company_id='30000000-0000-4000-8000-000000000001';
insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note)
 select r.organization_id,r.prospect_id,r.id,c,'confirmed','Synthetic confirmed' from public.prospect_research r
 cross join unnest(array['industry','region','employee_count']) c;
insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note)
 select r.organization_id,r.prospect_id,r.id,c,'unknown','Synthetic unknown' from public.prospect_research r
 cross join unnest(array['project_value','decision_maker']) c;
select pg_temp.contact_denied($s$insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) select organization_id,id,'OK','self approval' from public.prospects where company_id='30000000-0000-4000-8000-000000000001'$s$,'seller cannot self-approve');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select pg_temp.contact_assert(not public.gh_contact_reviewable('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001'),'unknown checks block contact review');
update public.crm_companies set customer_check='clear',contact_check='clear',marketing_check='clear'
 where id='30000000-0000-4000-8000-000000000001';
select pg_temp.contact_assert(public.gh_contact_reviewable('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001'),'three confirmed firmographics and real route reviewable');
insert into public.prospect_reviews(organization_id,prospect_id,decision,reason)
 select organization_id,id,'OK','Authorized contact only' from public.prospects where company_id='30000000-0000-4000-8000-000000000001';
select pg_temp.contact_assert(public.gh_contact_ready('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001'),'contact approval without qualification');
select pg_temp.contact_assert(not public.gh_crm_ready('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001'),'qualification remains blocked');
select pg_temp.contact_assert((select icp_score=60 and not projects_over_3000 and not decision_maker_verified from public.crm_companies where id='30000000-0000-4000-8000-000000000001'),'unknown sales fields unchanged');
select pg_temp.contact_assert((select count(*)=0 from public.crm_personal_sales_queue),'manager does not see seller personal queue');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select pg_temp.contact_assert((select count(*)=1 from public.crm_personal_sales_queue),'assigned seller sees contact-only company');
select pg_temp.contact_denied($s$insert into public.sales_opportunities(organization_id,company_id,prospect_id,stage_id,title,next_action) select organization_id,company_id,id,'50000000-0000-4000-8000-000000000001','Premature','Too early' from public.prospects where company_id='30000000-0000-4000-8000-000000000001'$s$,'unqualified opportunity remains blocked');
select pg_temp.contact_assert(not public.gh_contact_ready('20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002'),'other tenant cannot disclose eligibility');
-- A new source-level EI must close the projection immediately without a
-- database status edit. Revert the synthetic addition to test other gates.
reset role;
savepoint source_denial;
insert into public.crm_intake_records(organization_id,source_name,source_version,source_row,source_kind,name,business_id,review_status,raw_record)
 values('20000000-0000-4000-8000-000000000001','Synthetic deny','1',1,'prospect','Synthetic A','1234567-1','EPÄSELVÄ','{"contact_allowed":"EI"}');
set local role authenticated;
select pg_temp.contact_assert((select count(*)=0 from public.crm_personal_sales_queue),'unlinked source EI closes queue on business ID');
select pg_temp.contact_denied($s$insert into public.crm_contact_history(organization_id,company_id,kind,channel,note) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','contact','email','blocked source')$s$,'direct insert cannot bypass source denial');
rollback to source_denial;
reset role;
savepoint pending_snapshot;
insert into public.crm_intake_records(organization_id,source_name,source_version,source_row,source_kind,name,business_id,review_status,linked_company_id,raw_record)
 values('20000000-0000-4000-8000-000000000001','GH_CRM_MASTER_CONSOLIDATED_2026-12-28','synthetic',1,'prospect','Synthetic A','1234567-1','EPÄSELVÄ','30000000-0000-4000-8000-000000000001','{"contact_allowed":"EI","reason":"GH OS OK – kontaktointi edellyttää erikseen ajantasaisen vapautusportin.","state":"OK","suppression":false,"conflict":false}');
set local role authenticated;
select pg_temp.contact_assert((select count(*)=0 from public.crm_personal_sales_queue),'pending snapshot blocks prior to explicit reconciliation');
select pg_temp.contact_denied($s$insert into gh_private.crm_contact_source_reconciliations(organization_id,company_id,source_id,source_digest,evidence) select organization_id,linked_company_id,id,repeat('0',32),'forged' from crm_intake_records where source_version='synthetic'$s$,'seller cannot reconcile source');
reset role;
insert into gh_private.crm_contact_source_reconciliations(organization_id,company_id,source_id,source_digest,evidence)
 select organization_id,linked_company_id,id,md5(raw_record::text),'Synthetic operator verified internal pending gate' from crm_intake_records where source_version='synthetic';
set local role authenticated;
select pg_temp.contact_assert((select count(*)=1 from public.crm_personal_sales_queue),'exact audited pending snapshot is not a customer denial; still requires review');
reset role;
update crm_intake_records set raw_record=raw_record||'{"contact_permission":"EI"}'::jsonb where source_version='synthetic';
set local role authenticated;
select pg_temp.contact_assert((select count(*)=0 from public.crm_personal_sales_queue),'explicit denial or changed digest overrides existing resolution');
rollback to pending_snapshot;
set local role authenticated;
savepoint stale;
insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note)
 select organization_id,prospect_id,id,'industry','confirmed','retaken evidence' from public.prospect_research;
select pg_temp.contact_assert((select count(*)=0 from public.crm_personal_sales_queue),'new evidence invalidates prior review');
rollback to stale;
savepoint no_route;
update public.crm_contacts set email='',phone='' where company_id='30000000-0000-4000-8000-000000000001';
select pg_temp.contact_assert((select count(*)=0 from public.crm_personal_sales_queue),'missing route closes contact queue');
rollback to no_route;
savepoint optout;
insert into public.suppression_list(organization_id,company_id,reason)
 values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Synthetic do not contact');
select pg_temp.contact_assert((select count(*)=0 from public.crm_personal_sales_queue),'suppression immediately closes contact queue');
rollback to optout;
insert into public.crm_contact_history(organization_id,company_id,kind,channel,note)
 values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','contact','email','Synthetic authorized first contact');
select pg_temp.contact_assert((select status='HOLD' from public.crm_companies where id='30000000-0000-4000-8000-000000000001'),'first contact transitions to HOLD');
select pg_temp.contact_assert((select count(*)=1 from public.sales_tasks where automation_key='contact_followup' and status='open'),'first contact generates exactly one followup task');
select pg_temp.contact_assert((select count(*)=0 from public.crm_personal_sales_queue),'contacted company cannot be cold contacted again');
select pg_temp.contact_denied($s$insert into public.crm_contact_history(organization_id,company_id,kind,channel,note) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','contact','email','Duplicate')$s$,'duplicate cold contact denied');
reset role;
set local role anon;
select pg_temp.contact_denied($s$select public.gh_contact_ready('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001')$s$,'anonymous cannot call eligibility API');
reset role;
rollback;
