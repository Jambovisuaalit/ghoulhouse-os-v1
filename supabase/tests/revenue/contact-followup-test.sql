begin;
create function pg_temp.followup_assert(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; raise notice 'PASS: %',label; end $$;
create function pg_temp.followup_denied(stmt text,label text) returns void language plpgsql as $$
begin begin execute stmt; exception when insufficient_privilege or check_violation or unique_violation then raise notice 'PASS: %',label; return; end; raise exception 'FAIL: %',label; end $$;
set local role authenticated;
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
insert into public.prospect_research(organization_id,prospect_id,source_url,finding) select organization_id,id,'https://example.invalid/followup','Synthetic' from public.prospects where company_id='30000000-0000-4000-8000-000000000001';
insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note) select r.organization_id,r.prospect_id,r.id,c,'confirmed','Synthetic confirmed' from public.prospect_research r cross join unnest(array['industry','region','employee_count','project_value','decision_maker']) c;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
update public.crm_companies set customer_check='clear',contact_check='clear',marketing_check='clear' where id='30000000-0000-4000-8000-000000000001';
insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) select organization_id,id,'OK','Synthetic authorized' from public.prospects where company_id='30000000-0000-4000-8000-000000000001';
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
insert into public.crm_contact_history(organization_id,company_id,kind,channel,note) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','contact','phone','Synthetic verified contact');
select pg_temp.followup_assert((select count(*)=1 from public.sales_tasks where automation_key='contact_followup' and status='open'),'first authorized contact creates exactly one review task');
select pg_temp.followup_assert((select t.due_at=((h.occurred_at at time zone 'Europe/Helsinki')+interval '2 days') at time zone 'Europe/Helsinki' and t.assigned_to=h.actor_id from public.sales_tasks t join public.crm_contact_history h on t.source_contact_id=h.id where t.automation_key='contact_followup'),'task links exact contact and assigned member with due date');
select pg_temp.followup_assert(not public.gh_crm_ready('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001'),'automatic task never reopens contact gate');
select pg_temp.followup_denied($s$insert into public.sales_tasks(organization_id,prospect_id,title,automation_key,source_contact_id) select organization_id,prospect_id,'Forged','contact_followup',source_contact_id from public.sales_tasks where automation_key='contact_followup'$s$,'ordinary client cannot forge automation or provenance');
-- Imported historical events never schedule automatic tasks.
insert into public.crm_contact_history(organization_id,company_id,kind,channel,note) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','history','other','Synthetic history');
select pg_temp.followup_assert((select count(*)=1 from public.sales_tasks where automation_key='contact_followup'),'history import does not duplicate task');
reset role;
-- The partial unique index prevents direct duplicate operator inserts too.
select pg_temp.followup_denied($s$insert into public.sales_tasks(organization_id,prospect_id,title,assigned_to,automation_key,source_contact_id) select t.organization_id,t.prospect_id,'Duplicate',t.assigned_to,'contact_followup',h.id from public.sales_tasks t join public.crm_contact_history h on h.company_id='30000000-0000-4000-8000-000000000001' and h.kind='history' where t.automation_key='contact_followup'$s$,'one open automatic task per company');
set local role authenticated;
insert into public.suppression_list(organization_id,company_id,reason) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Synthetic optout');
select pg_temp.followup_assert((select count(*)=1 from public.sales_tasks where automation_key='contact_followup' and status='cancelled'),'suppression cancels open automated task');
select pg_temp.followup_denied($s$update public.sales_tasks set status='open' where automation_key='contact_followup'$s$,'suppressed auto task cannot reopen');
reset role;
rollback;
