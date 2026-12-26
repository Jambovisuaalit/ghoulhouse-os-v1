-- Additive candidate, NOT authorized/applied to production. No people/prices/stage seeds.
begin;

create table public.crm_contact_imports (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id),
 actor_id uuid not null default auth.uid(),
 request_id uuid not null,
 source_name text not null check(length(btrim(source_name)) between 1 and 120),
 rows jsonb not null check(jsonb_typeof(rows)='array' and jsonb_array_length(rows) between 1 and 50 and octet_length(rows::text)<=20000),
 status text not null default 'preview' check(status in ('preview','completed','review')),
 report jsonb not null default '[]',
 created_at timestamptz not null default clock_timestamp(),
 completed_at timestamptz,
 unique(organization_id,actor_id,request_id),
 foreign key(organization_id,actor_id) references public.memberships(organization_id,profile_id)
);
create index crm_contact_imports_actor_idx on public.crm_contact_imports(organization_id,actor_id,created_at desc);
alter table public.crm_contact_imports enable row level security;
revoke all on public.crm_contact_imports from public,anon,authenticated,service_role;
grant select on public.crm_contact_imports to authenticated;
create policy contact_import_read on public.crm_contact_imports for select to authenticated
 using(actor_id=auth.uid() and gh_private.has_permission(organization_id,'sales.read') and gh_private.has_permission(organization_id,'sales.create'));

create table public.crm_contact_import_events (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 import_id uuid not null references public.crm_contact_imports(id),
 actor_id uuid not null,
 event text not null check(event in ('preview','completed','review')),
 created_at timestamptz not null default clock_timestamp(),
 foreign key(organization_id,actor_id) references public.memberships(organization_id,profile_id)
);
alter table public.crm_contact_imports add constraint contact_import_org_id unique(organization_id,id);
alter table public.crm_contact_import_events add constraint contact_import_event_org_fk
 foreign key(organization_id,import_id) references public.crm_contact_imports(organization_id,id);
alter table public.crm_contact_import_events enable row level security;
revoke all on public.crm_contact_import_events from public,anon,authenticated,service_role;
grant select on public.crm_contact_import_events to authenticated;
create policy contact_import_event_read on public.crm_contact_import_events for select to authenticated
 using(actor_id=auth.uid() and gh_private.has_permission(organization_id,'sales.read') and gh_private.has_permission(organization_id,'sales.create'));

-- No raw CSV/contact PII in company audit log. Staged rows are visible only to their importer.
-- Shared per-organization lock serializes import/dedup and cooperating direct contact writes.
create function gh_private.contact_write_lock() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.organizations where id=new.organization_id for update;
 return new;
end $$;
revoke all on function gh_private.contact_write_lock() from public,anon,authenticated,service_role;
create trigger contact_write_lock before insert or update on public.crm_contacts
 for each row execute function gh_private.contact_write_lock();

create function gh_private.contact_import_plan(p_org uuid,p_rows jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare item jsonb; report jsonb:='[]'; seen jsonb:='[]'; bid text; nm text; em text; ph text; ti text;
 cid uuid; candidate uuid; matches integer; exact_matches integer; state text; idx integer:=0;
begin
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 50 or octet_length(p_rows::text)>20000 then
  raise exception 'Invalid import' using errcode='23514';
 end if;
 for item in select value from jsonb_array_elements(p_rows) loop
  idx:=idx+1; cid:=null; candidate:=null; state:='READY';
  bid:=regexp_replace(btrim(coalesce(item->>'business_id','')),'[[:space:]]','','g');
  if bid ~ '^[0-9]{8}$' then bid:=substring(bid,1,7)||'-'||substring(bid,8,1);end if;
  nm:=btrim(coalesce(item->>'name',''));ti:=btrim(coalesce(item->>'title',''));
  em:=lower(btrim(coalesce(item->>'email','')));ph:=regexp_replace(coalesce(item->>'phone',''),'[[:space:]().-]','','g');
  if not coalesce(gh_private.crm_valid_business_id(bid),false) then state:='INVALID_ID';
  else select id into cid from public.crm_companies where organization_id=p_org and business_id=bid;
   if cid is null then state:='COMPANY_NOT_FOUND';end if;
  end if;
  if state='READY' and (length(nm) not between 1 and 200 or length(ti)>120 or length(em)>254 or length(ph)>50
    or (em='' and ph='') or (em<>'' and em !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
    or (ph<>'' and ph !~ '^\+?[0-9]{5,20}$')) then state:='INVALID_CONTACT';end if;
  if state='READY' then
   select count(*),count(*) filter(where c.company_id=cid and lower(btrim(c.name))=lower(nm)
      and lower(btrim(c.email))=em and regexp_replace(c.phone,'[[:space:]().-]','','g')=ph)
    into matches,exact_matches from public.crm_contacts c where c.organization_id=p_org
    and ((em<>'' and lower(btrim(c.email))=em) or (ph<>'' and regexp_replace(c.phone,'[[:space:]().-]','','g')=ph));
   if matches=1 and exact_matches=1 then state:='DUPLICATE';
   elsif matches>0 then state:='IDENTITY_CONFLICT';end if;
   if state='READY' and exists(select 1 from jsonb_array_elements(seen) s where
     (em<>'' and s->>'email'=em) or (ph<>'' and s->>'phone'=ph)) then state:='IDENTITY_CONFLICT';end if;
  end if;
  seen:=seen||jsonb_build_array(jsonb_build_object('email',em,'phone',ph));
  report:=report||jsonb_build_array(jsonb_build_object('row',idx,'state',state,'company_id',cid,
    'business_id',bid,'name',nm,'title',ti,'email',em,'phone',ph));
 end loop;
 return report;
end $$;
revoke all on function gh_private.contact_import_plan(uuid,jsonb) from public,anon,authenticated,service_role;

create function public.gh_contact_import_preview(p_org uuid,p_request uuid,p_source text,p_rows jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare iid uuid; old public.crm_contact_imports%rowtype; plan jsonb;
begin
 perform gh_private.commercial_require(p_org,'sales.create');
 perform 1 from public.organizations where id=p_org for update;
 select * into old from public.crm_contact_imports where organization_id=p_org and actor_id=auth.uid() and request_id=p_request;
 if found then
  if old.rows is distinct from p_rows or old.source_name is distinct from btrim(p_source) then raise exception 'Request already bound' using errcode='23514';end if;
  return old.id;
 end if;
 plan:=gh_private.contact_import_plan(p_org,p_rows);
 insert into public.crm_contact_imports(organization_id,actor_id,request_id,source_name,rows,report)
 values(p_org,auth.uid(),p_request,btrim(p_source),p_rows,plan) returning id into iid;
 insert into public.crm_contact_import_events(organization_id,import_id,actor_id,event) values(p_org,iid,auth.uid(),'preview');
 return iid;
end $$;

create function public.gh_contact_import_commit(p_org uuid,p_import uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare batch public.crm_contact_imports%rowtype; plan jsonb; item jsonb;
begin
 perform gh_private.commercial_require(p_org,'sales.create');
 perform 1 from public.organizations where id=p_org for update;
 select * into batch from public.crm_contact_imports where organization_id=p_org and id=p_import and actor_id=auth.uid() for update;
 if not found then raise exception 'Import not accessible' using errcode='42501';end if;
 if batch.status='completed' then return batch.id;end if;
 plan:=gh_private.contact_import_plan(p_org,batch.rows);
 -- Recompute against current DB; never trust a prior browser dry-run or submitted company UUID.
 if exists(select 1 from jsonb_array_elements(plan) x where x->>'state' not in ('READY','DUPLICATE')) then
  if batch.status='review' and batch.report=plan then return batch.id;end if;
  update public.crm_contact_imports set status='review',report=plan where id=batch.id;
  insert into public.crm_contact_import_events(organization_id,import_id,actor_id,event) values(p_org,batch.id,auth.uid(),'review');
  return batch.id;
 end if;
 for item in select value from jsonb_array_elements(plan) loop
  if item->>'state'='READY' then
   insert into public.crm_contacts(organization_id,company_id,name,title,email,phone)
   values(p_org,(item->>'company_id')::uuid,item->>'name',item->>'title',item->>'email',item->>'phone');
  end if;
 end loop;
 update public.crm_contact_imports set status='completed',report=plan,completed_at=clock_timestamp() where id=batch.id;
 insert into public.crm_contact_import_events(organization_id,import_id,actor_id,event) values(p_org,batch.id,auth.uid(),'completed');
 return batch.id;
end $$;
revoke all on function public.gh_contact_import_preview(uuid,uuid,text,jsonb),public.gh_contact_import_commit(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.gh_contact_import_preview(uuid,uuid,text,jsonb),public.gh_contact_import_commit(uuid,uuid) to authenticated;

-- Research lifecycle is NOT the eligibility state (HOLD/BLOCKED remain separate).
alter table public.prospects add column workflow_stage text not null default 'PROSPECT'
 check(workflow_stage in ('PROSPECT','RESEARCH','QUALIFICATION','APPROVED'));
grant update(workflow_stage) on public.prospects to authenticated;
create function gh_private.prospect_stage_guard() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='INSERT' then
  if new.workflow_stage<>'PROSPECT' then raise exception 'Start at PROSPECT' using errcode='23514';end if;
 elsif new.workflow_stage is distinct from old.workflow_stage then
  if not ((old.workflow_stage='PROSPECT' and new.workflow_stage='RESEARCH')
   or(old.workflow_stage='RESEARCH' and new.workflow_stage='QUALIFICATION')
   or(old.workflow_stage='QUALIFICATION' and new.workflow_stage='APPROVED')
   or(old.workflow_stage='APPROVED' and new.workflow_stage='RESEARCH')
   or(old.workflow_stage='QUALIFICATION' and new.workflow_stage='RESEARCH')) then
   raise exception 'Stage transition denied' using errcode='23514';end if;
  if new.workflow_stage='APPROVED' and not coalesce(gh_private.has_permission(new.organization_id,'management.write'),false) then
   raise exception 'Approval authority required' using errcode='42501';end if;
  if new.workflow_stage='APPROVED' and not public.gh_crm_ready(new.organization_id,new.company_id) then
   raise exception 'Current evidence and review required' using errcode='23514';end if;
 end if;
 return new;
end $$;
revoke all on function gh_private.prospect_stage_guard() from public,anon,authenticated,service_role;
create trigger prospect_stage_guard before insert or update on public.prospects for each row execute function gh_private.prospect_stage_guard();
create function gh_private.prospect_stage_audit() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if old.workflow_stage is distinct from new.workflow_stage and new.company_id is not null then
  insert into public.company_events(organization_id,company_id,actor_id,resource,record_id,operation,old_state,new_state)
  values(new.organization_id,new.company_id,auth.uid(),'prospect_stage',new.id,'UPDATE',jsonb_build_object('stage',old.workflow_stage),jsonb_build_object('stage',new.workflow_stage));
 end if;
 return new;
end $$;
revoke all on function gh_private.prospect_stage_audit() from public,anon,authenticated,service_role;
create trigger prospect_stage_audit after update on public.prospects for each row execute function gh_private.prospect_stage_audit();

create function public.gh_prospect_stage(p_org uuid,p_prospect uuid,p_stage text) returns uuid
language plpgsql security invoker set search_path='' as $$
begin
 if not coalesce(gh_private.has_permission(p_org,'sales.read'),false) or not coalesce(gh_private.has_permission(p_org,'sales.update'),false) then raise exception 'Access denied' using errcode='42501';end if;
 update public.prospects set workflow_stage=p_stage where organization_id=p_org and id=p_prospect;
 if not found then raise exception 'Prospect not accessible' using errcode='42501';end if;
 return p_prospect;
end $$;
-- This invoker function uses the existing protected mutation RLS/trigger path.
revoke all on function public.gh_prospect_stage(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.gh_prospect_stage(uuid,uuid,text) to authenticated;
-- No automatic stage or catalog activation. Configure only after operator approval.

create table public.crm_sales_records (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 opportunity_id uuid not null,
 company_id uuid not null,
 actor_id uuid not null default auth.uid(),
 kind text not null check(kind in ('discovery','loss','handoff_request')),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=10000),
 created_at timestamptz not null default clock_timestamp(),
 foreign key(organization_id,opportunity_id) references public.sales_opportunities(organization_id,id),
 foreign key(organization_id,company_id) references public.crm_companies(organization_id,id),
 foreign key(organization_id,actor_id) references public.memberships(organization_id,profile_id)
);
create index crm_sales_records_timeline_idx on public.crm_sales_records(organization_id,opportunity_id,created_at desc);
alter table public.crm_sales_records enable row level security;
revoke all on public.crm_sales_records from public,anon,authenticated,service_role;
grant select on public.crm_sales_records to authenticated;
create policy sales_record_read on public.crm_sales_records for select to authenticated
 using(gh_private.has_permission(organization_id,'sales.read') and (actor_id=auth.uid() or gh_private.has_permission(organization_id,'management.read')));

create function public.gh_sales_record(p_org uuid,p_opportunity uuid,p_kind text,p_payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare opp public.sales_opportunities%rowtype; stage public.sales_pipeline_stages%rowtype; rid uuid; reason text; draft uuid;
begin
 perform gh_private.commercial_require(p_org,'sales.update');
 select * into opp from public.sales_opportunities where organization_id=p_org and id=p_opportunity for update;
 if not found or opp.assigned_to<>auth.uid() then raise exception 'Own opportunity required' using errcode='42501';end if;
 if jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>10000 then raise exception 'Invalid payload' using errcode='23514';end if;
 select * into stage from public.sales_pipeline_stages where organization_id=p_org and id=opp.stage_id and active;
 if not found then raise exception 'Active stage required' using errcode='23514';end if;
 if p_kind='discovery' then
  if stage.outcome<>'open' or not public.gh_crm_ready(p_org,opp.company_id) then raise exception 'Current eligible opportunity required' using errcode='23514';end if;
  if exists(select 1 from unnest(array['current_state','need','budget','decision_maker','timeline']) k
    where length(btrim(coalesce(p_payload->>k,''))) not between 1 and 1000) then raise exception 'Discovery fields required' using errcode='23514';end if;
  -- Store only approved fields; never arbitrary browser keys.
  p_payload:=jsonb_build_object('current_state',p_payload->>'current_state','need',p_payload->>'need','budget',p_payload->>'budget','decision_maker',p_payload->>'decision_maker','timeline',p_payload->>'timeline');
 elsif p_kind='loss' then
  reason:=p_payload->>'reason';
  if stage.outcome<>'lost' or reason not in ('budget','timing','no_need','competitor','no_response','other') or reason is null or length(btrim(coalesce(p_payload->>'note',''))) not between 1 and 1000 then raise exception 'Lost stage and reason required' using errcode='23514';end if;
  p_payload:=jsonb_build_object('reason',reason,'note',p_payload->>'note');
 elsif p_kind='handoff_request' then
  perform gh_private.commercial_require(p_org,'management.write');
  if stage.outcome<>'won' then raise exception 'Won opportunity required' using errcode='23514';end if;
  draft:=(p_payload->>'contract_draft_id')::uuid;
  if not exists(select 1 from public.commercial_contract_drafts d join public.commercial_offers o on(o.organization_id,o.id)=(d.organization_id,d.offer_id)
    where d.organization_id=p_org and d.id=draft and o.opportunity_id=opp.id)
    or length(btrim(coalesce(p_payload->>'note',''))) not between 1 and 1000 then raise exception 'Related contract draft and note required' using errcode='23514';end if;
  -- This is a pending handoff REQUEST, not proof of customer acceptance, signature or project creation.
  if exists(select 1 from public.crm_sales_records where organization_id=p_org and opportunity_id=opp.id and kind='handoff_request') then
   select id into rid from public.crm_sales_records where organization_id=p_org and opportunity_id=opp.id and kind='handoff_request' order by created_at limit 1;return rid;
  end if;
  p_payload:=jsonb_build_object('contract_draft_id',draft,'note',p_payload->>'note','state','pending_acceptance_verification');
 else raise exception 'Unknown operation' using errcode='23514';end if;
 insert into public.crm_sales_records(organization_id,opportunity_id,company_id,actor_id,kind,payload)
 values(p_org,opp.id,opp.company_id,auth.uid(),p_kind,p_payload) returning id into rid;
 insert into public.company_events(organization_id,company_id,actor_id,resource,record_id,operation,new_state)
 values(p_org,opp.company_id,auth.uid(),'crm_sales_records',rid,'INSERT',jsonb_build_object('kind',p_kind,'opportunity_id',opp.id));
 return rid;
end $$;
revoke all on function public.gh_sales_record(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.gh_sales_record(uuid,uuid,text,jsonb) to authenticated;
commit;
