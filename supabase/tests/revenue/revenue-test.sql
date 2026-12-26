-- Run after upgrade-fixture and Revenue Engine migration in disposable PG17 only.
begin;
create function pg_temp.rv_assert(ok boolean, label text) returns void language plpgsql as $$
begin
 if ok is distinct from true then raise exception 'FAIL: %',label; end if;
 raise notice 'PASS: %',label;
end $$;
create function pg_temp.rv_denied(stmt text, code text, label text) returns void language plpgsql as $$
begin
 begin execute stmt;
 exception when others then
  if sqlstate<>code then raise exception 'FAIL: % expected %, got %: %',label,code,sqlstate,sqlerrm; end if;
  raise notice 'PASS: %',label; return;
 end;
 raise exception 'FAIL: % unexpectedly succeeded',label;
end $$;
create function pg_temp.rv_id(prefix integer,n integer) returns uuid language sql immutable as $$
 select (lpad(prefix::text,8,'0')||'-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid
$$;
select pg_temp.rv_assert((select count(*)=3 from public.prospects),'all existing companies mapped once');
select pg_temp.rv_assert((select count(*)=2 from public.company_contacts),'existing contacts linked');
select pg_temp.rv_assert((select count(*)=1 from public.suppression_list),'existing opt-out preserved');
select pg_temp.rv_assert((select count(*)=3 from public.crm_companies),'existing company rows unchanged');
insert into public.sales_pipeline_stages(id,organization_id,code,label,position) values
 (pg_temp.rv_id(50000000,1),pg_temp.rv_id(20000000,1),'qualified','Qualified',1),
 (pg_temp.rv_id(50000000,2),pg_temp.rv_id(20000000,2),'qualified','Qualified',1);
set local role authenticated;
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
select set_config('request.jwt.claim.sub',pg_temp.rv_id(10000000,3)::text,true);
insert into public.prospect_research(organization_id,prospect_id,source_url,finding)
 select organization_id,id,'https://example.invalid/b','Synthetic B evidence' from public.prospects;
insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note)
 select r.organization_id,r.prospect_id,r.id,c,'confirmed','Synthetic B checked'
 from public.prospect_research r cross join unnest(array['industry','region','employee_count','project_value','decision_maker']) c;
insert into public.prospect_reviews(organization_id,prospect_id,decision,reason)
 select organization_id,id,'OK','Synthetic B approval' from public.prospects;
insert into public.sales_opportunities(organization_id,prospect_id,company_id,stage_id,title)
 select organization_id,id,company_id,pg_temp.rv_id(50000000,2),'Synthetic B opportunity' from public.prospects;
insert into public.sales_tasks(organization_id,prospect_id,opportunity_id,title)
 select organization_id,prospect_id,id,'Synthetic B task' from public.sales_opportunities;
insert into public.crm_contact_history(organization_id,company_id,kind,channel,note,opportunity_id)
 select organization_id,company_id,'opt_out','phone','Synthetic B opt-out',id from public.sales_opportunities;
do $$
declare t text; n integer;
begin
 foreach t in array array['companies','contacts','sales_activities','company_contacts','prospects','prospect_research','prospect_verifications','prospect_reviews','suppression_list','sales_pipeline_stages','sales_opportunities','sales_tasks'] loop
  execute format('select count(*) from public.%I',t) into n;
  perform pg_temp.rv_assert(n>0,'nonempty tenant B fixture: '||t);
 end loop;
end $$;
select set_config('request.jwt.claim.sub',pg_temp.rv_id(10000000,1)::text,true);
do $$
declare t text; n int;
begin
 foreach t in array array['companies','contacts','sales_activities','company_contacts','prospects','prospect_research','prospect_verifications','prospect_reviews','suppression_list','sales_pipeline_stages','sales_opportunities','sales_tasks'] loop
  execute format('select count(*) from public.%I where organization_id=$1',t) into n using pg_temp.rv_id(20000000,2);
  perform pg_temp.rv_assert(n=0,'no cross-tenant read: '||t);
  perform pg_temp.rv_denied(format('delete from public.%I where false',t),'42501','no client delete: '||t);
 end loop;
end $$;
select pg_temp.rv_assert((select count(*)=2 from public.companies),'own companies visible');
update public.prospects set intake_record_id=pg_temp.rv_id(60000000,1) where company_id=pg_temp.rv_id(30000000,1);
select pg_temp.rv_assert((select intake_record_id=pg_temp.rv_id(60000000,1) from public.prospects where company_id=pg_temp.rv_id(30000000,1)),'existing prospect can link reviewed source');
select pg_temp.rv_denied('update public.prospects set intake_record_id=null where company_id=pg_temp.rv_id(30000000,1)','23514','source provenance immutable');
insert into public.prospects(organization_id,intake_record_id) values(pg_temp.rv_id(20000000,1),pg_temp.rv_id(60000000,2));
select pg_temp.rv_assert((select company_id is null from public.prospects where intake_record_id=pg_temp.rv_id(60000000,2)),'unresolved prospect does not fabricate business ID');
select pg_temp.rv_denied('insert into public.prospects(organization_id,intake_record_id) values(pg_temp.rv_id(20000000,1),pg_temp.rv_id(60000000,3))','23514','suppression source cannot become prospect');
select pg_temp.rv_denied('insert into public.prospects(organization_id,intake_record_id) values(pg_temp.rv_id(20000000,1),pg_temp.rv_id(60000000,4))','23514','cross-tenant source link denied');
select pg_temp.rv_denied('insert into public.company_contacts(organization_id,company_id,contact_id) values (pg_temp.rv_id(20000000,1),pg_temp.rv_id(30000000,1),pg_temp.rv_id(40000000,2))','23503','cross-tenant contact link');
select pg_temp.rv_denied('insert into public.prospects(organization_id,company_id) values (pg_temp.rv_id(20000000,2),pg_temp.rv_id(30000000,2))','42501','cross-tenant prospect insert');
select pg_temp.rv_denied('update public.prospects set organization_id=pg_temp.rv_id(20000000,2)','42501','tenant identity immutable');
select pg_temp.rv_denied('update public.prospects set assigned_to=pg_temp.rv_id(10000000,2) where company_id=pg_temp.rv_id(30000000,1)','42501','cannot reassign another seller');
insert into public.crm_contacts(organization_id,company_id,name) values (pg_temp.rv_id(20000000,1),pg_temp.rv_id(30000000,1),'Synthetic added contact');
select pg_temp.rv_assert((select count(*)=2 from public.company_contacts),'legacy contact auto-linked');
insert into public.prospect_research(organization_id,prospect_id,source_url,finding)
 select organization_id,id,'https://example.invalid/evidence','Synthetic evidence' from public.prospects where company_id=pg_temp.rv_id(30000000,1);
insert into public.prospect_verifications(organization_id,prospect_id,research_id,criterion,result,note)
 select r.organization_id,r.prospect_id,r.id,c,'confirmed','Synthetic checked'
 from public.prospect_research r cross join unnest(array['industry','region','employee_count','project_value','decision_maker']) c;
select pg_temp.rv_assert((select count(*)=5 from public.prospect_verifications),'five current verification rows');
select pg_temp.rv_denied('insert into public.prospect_research(organization_id,prospect_id,source_url,finding,actor_id) select organization_id,id,''https://example.invalid'',''spoof'',pg_temp.rv_id(10000000,2) from public.prospects where company_id=pg_temp.rv_id(30000000,1)','42501','actor spoof prevented');
select pg_temp.rv_denied('update public.prospect_verifications set result=''rejected''','42501','verification append only');
select pg_temp.rv_denied('insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) select organization_id,id,''OK'',''unauthorized'' from public.prospects where company_id=pg_temp.rv_id(30000000,1)','42501','seller cannot approve review');
select pg_temp.rv_denied('insert into public.sales_opportunities(organization_id,prospect_id,company_id,stage_id,title) select organization_id,id,company_id,pg_temp.rv_id(50000000,1),''unapproved'' from public.prospects where company_id=pg_temp.rv_id(30000000,1)','23514','opportunity requires review');
select set_config('request.jwt.claim.sub',pg_temp.rv_id(10000000,2)::text,true);
select pg_temp.rv_denied('insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) select organization_id,id,''OK'',''blocked'' from public.prospects where company_id=pg_temp.rv_id(30000000,3)','23514','blocked company cannot be approved');
select pg_temp.rv_denied('insert into public.prospect_reviews(organization_id,prospect_id,decision,reason) select organization_id,id,''ESTO'',''not yet blocked'' from public.prospects where company_id=pg_temp.rv_id(30000000,1)','23514','ESTO review requires real suppression');
insert into public.prospect_reviews(organization_id,prospect_id,decision,reason)
 select organization_id,id,'OK','Synthetic approval' from public.prospects where company_id=pg_temp.rv_id(30000000,1);
select pg_temp.rv_assert((select count(*)=1 from public.prospect_reviews),'authorized reviewer approves');
select set_config('request.jwt.claim.sub',pg_temp.rv_id(10000000,1)::text,true);
insert into public.sales_opportunities(organization_id,prospect_id,company_id,stage_id,title,estimated_monthly_value_cents)
 select organization_id,id,company_id,pg_temp.rv_id(50000000,1),'Synthetic opportunity',75000 from public.prospects where company_id=pg_temp.rv_id(30000000,1);
insert into public.sales_tasks(organization_id,prospect_id,opportunity_id,title)
 select organization_id,prospect_id,id,'Synthetic task' from public.sales_opportunities;
select pg_temp.rv_assert((select count(*)=1 from public.sales_tasks),'seller creates linked task');
select pg_temp.rv_denied('update public.sales_opportunities set stage_id=pg_temp.rv_id(50000000,2)','23514','cross-tenant stage denied');
select pg_temp.rv_denied('update public.sales_pipeline_stages set active=false','42501','catalog operator-only');
insert into public.crm_contact_history(organization_id,company_id,kind,channel,note,opportunity_id)
 select organization_id,company_id,'contact','phone','Synthetic contact',id from public.sales_opportunities;
select pg_temp.rv_assert((select count(*)=1 from public.sales_activities),'legacy activity is canonical');
select set_config('request.jwt.claim.sub',pg_temp.rv_id(10000000,2)::text,true);
update public.sales_tasks set status='done';
select pg_temp.rv_assert((select status='open' from public.sales_tasks),'other seller cannot modify task');
select set_config('request.jwt.claim.sub',pg_temp.rv_id(10000000,1)::text,true);
insert into public.suppression_list(organization_id,company_id,reason)
 values(pg_temp.rv_id(20000000,1),pg_temp.rv_id(30000000,1),'Synthetic new opt-out');
select pg_temp.rv_assert((select status='ESTO' from public.companies where id=pg_temp.rv_id(30000000,1)),'suppression atomically blocks legacy CRM');
select pg_temp.rv_denied('update public.crm_companies set status=''OK'' where id=pg_temp.rv_id(30000000,1)','23514','cannot remove opt-out');
select pg_temp.rv_denied('insert into public.crm_contact_history(organization_id,company_id,kind,channel,note) values(pg_temp.rv_id(20000000,1),pg_temp.rv_id(30000000,1),''contact'',''phone'',''blocked'')','42501','blocked outbound log rejected');
select pg_temp.rv_denied('update public.suppression_list set reason=''fake''','42501','suppression append only');
do $$
declare n integer; t text; u integer;
begin
 foreach u in array array[4,5] loop
  perform set_config('request.jwt.claim.sub',pg_temp.rv_id(10000000,u)::text,true);
  foreach t in array array['companies','contacts','sales_activities','company_contacts','prospects','prospect_research','prospect_verifications','prospect_reviews','suppression_list','sales_pipeline_stages','sales_opportunities','sales_tasks'] loop
   execute format('select count(*) from public.%I',t) into n;
   perform pg_temp.rv_assert(n=0,'technical or suspended denied: '||u||' '||t);
  end loop;
 end loop;
 perform set_config('request.jwt.claim.sub',pg_temp.rv_id(10000000,1)::text,true);
 perform set_config('request.jwt.claims','{"is_anonymous":true}',true);
 perform pg_temp.rv_assert((select count(*)=0 from public.companies),'anonymous Auth user denied');
end $$;
reset role;
set local role anon;
select pg_temp.rv_denied('select * from public.companies','42501','anon has no view grant');
reset role;
rollback;
