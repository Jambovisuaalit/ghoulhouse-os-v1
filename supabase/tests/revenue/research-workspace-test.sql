-- Isolated synthetic tenants only; verifies the actual candidate, not UI-only filters.
begin;
create function pg_temp.r_assert(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; raise notice 'PASS: %',label; end $$;
create function pg_temp.r_denied(stmt text,label text) returns void language plpgsql as $$
begin begin execute stmt; exception when insufficient_privilege or check_violation then
 raise notice 'PASS: %',label; return; end; raise exception 'FAIL: %',label; end $$;
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000006','research-one@example.invalid'),
 ('10000000-0000-4000-8000-000000000007','research-two@example.invalid');
insert into public.profiles(id,display_name) values ('10000000-0000-4000-8000-000000000006','Synthetic research 1'),('10000000-0000-4000-8000-000000000007','Synthetic research 2');
insert into public.memberships(organization_id,profile_id,status) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000006','active'),
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000007','active');
insert into public.membership_roles(organization_id,profile_id,role_code) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000006','management'),
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000007','management');
insert into public.work_tasks(id,organization_id,assigned_to,title,status) values
 ('90000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000006','Synthetic first research','open'),
 ('90000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000007','Synthetic second research','open'),
 ('90000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','Synthetic foreign research','open');
insert into public.crm_research_assignments(id,organization_id,company_id,assigned_to,work_task_id,batch_no,position) values
 ('80000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000006','90000000-0000-4000-8000-000000000001',1,1),
 ('80000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000007','90000000-0000-4000-8000-000000000002',1,1),
 ('80000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','90000000-0000-4000-8000-000000000003',1,1);
select pg_temp.r_denied($s$insert into public.crm_research_assignments(organization_id,company_id,assigned_to,work_task_id,batch_no,position) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000006','90000000-0000-4000-8000-000000000003',2,2)$s$,'wrong tenant work reference rejected even for operator');
set local role authenticated;
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
select pg_temp.r_assert((select count(*)=1 from public.crm_research_workspace),'researcher sees exactly their assignment');
select pg_temp.r_assert((select count(*)=1 from public.crm_research_assignments),'raw assignment table also scoped');
select pg_temp.r_assert((select count(*)=0 from public.crm_research_workspace where assigned_to<>auth.uid()),'no colleague assignments');
select pg_temp.r_assert((select count(*)=0 from public.crm_research_workspace where organization_id='20000000-0000-4000-8000-000000000002'),'no foreign data');
select pg_temp.r_denied($s$insert into public.crm_research_assignments(organization_id,company_id,assigned_to,work_task_id,batch_no,position) values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000006','90000000-0000-4000-8000-000000000001',1,2)$s$,'client cannot self-assign');
select pg_temp.r_denied($s$update public.crm_research_assignments set company_id='30000000-0000-4000-8000-000000000003'$s$,'client cannot alter company');
select pg_temp.r_denied($s$update public.crm_research_assignments set assigned_to='10000000-0000-4000-8000-000000000007'$s$,'client cannot alter assignee');
select pg_temp.r_denied($s$update public.crm_research_assignments set revision=999$s$,'client cannot forge revision');
select pg_temp.r_denied($s$update public.crm_research_assignments set source_url='http://example.invalid'$s$,'non-HTTPS source denied');
select pg_temp.r_denied($s$update public.crm_research_assignments set state='submitted'$s$,'empty handoff denied');
update public.crm_research_assignments set finding='Synthetic first source',source_url='https://example.invalid/source',assessment='evidence' where id='80000000-0000-4000-8000-000000000001';
select pg_temp.r_assert((select revision=2 and state='open' from public.crm_research_workspace),'own draft save increments revision');
update public.crm_research_assignments set state='submitted' where id='80000000-0000-4000-8000-000000000001' and revision=2;
select pg_temp.r_assert((select revision=3 and state='submitted' and submitted_at is not null from public.crm_research_workspace),'handoff stored with server timestamp');
with changed as(update public.crm_research_assignments set finding='alter submission' returning id) select pg_temp.r_assert((select count(*)=0 from changed),'submission cannot be edited');
select pg_temp.r_assert(not public.gh_has_permission('20000000-0000-4000-8000-000000000001','sales.read'),'researcher still has no sales permission');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000007',true);
select pg_temp.r_assert((select count(*)=1 and bool_and(crm_status='ESTO') from public.crm_research_workspace),'other owner sees only their own explicitly blocked research subject');
update public.crm_research_assignments set assessment='blocker',finding='Synthetic missing public source and opt-out; do not contact',state='submitted';
select pg_temp.r_assert((select state='submitted' and assessment='blocker' from public.crm_research_workspace),'blocker handoff needs no fictitious source');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select pg_temp.r_assert((select count(*)=2 from public.crm_research_workspace),'sales manager sees own organization handoffs');
with changed as(update public.crm_research_assignments set finding='other user write' returning id) select pg_temp.r_assert((select count(*)=0 from changed),'manager cannot edit other researcher evidence');
select pg_temp.r_assert((select count(*)=0 from public.crm_research_workspace where organization_id='20000000-0000-4000-8000-000000000002'),'manager cannot read foreign organization');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select pg_temp.r_assert((select count(*)=0 from public.crm_research_workspace),'seller without research management access denied');
reset role;
select pg_temp.r_assert((select count(*)=0 from public.crm_contact_history),'no outreach history manufactured');
select pg_temp.r_assert((select status='ESTO' from public.crm_companies where id='30000000-0000-4000-8000-000000000003'),'suppression unchanged');
select pg_temp.r_assert((select count(*)=0 from public.crm_contactable_companies),'research handoff not contact approval');
update public.work_tasks set assigned_to='10000000-0000-4000-8000-000000000007' where id='90000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
select pg_temp.r_assert((select count(*)=0 from public.crm_research_workspace),'reassigned parent task revokes old access');
reset role;
set local role anon;
select pg_temp.r_denied($s$select * from public.crm_research_workspace$s$,'anonymous cannot read view');
reset role;
rollback;
