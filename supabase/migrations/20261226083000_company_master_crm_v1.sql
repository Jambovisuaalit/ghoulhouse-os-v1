-- Additive candidate only. Do not apply to any remote database without approval.
begin;

-- Canonical master is crm_companies. No second company/contact register.
alter table public.crm_companies
 add column approval_revision bigint not null default 1,
 add column customer_check text not null default 'unknown' check(customer_check in ('unknown','clear','blocked')),
 add column contact_check text not null default 'unknown' check(contact_check in ('unknown','clear','blocked')),
 add column marketing_check text not null default 'unknown' check(marketing_check in ('unknown','clear','blocked')),
 add column updated_at timestamptz not null default now();
grant update(customer_check,contact_check,marketing_check) on public.crm_companies to authenticated;
alter table public.prospect_reviews add column company_revision bigint;
-- Existing reviews are not silently re-approved against changed company facts.

create table public.sales_stage_transitions (
 organization_id uuid not null,
 from_stage_id uuid not null,
 to_stage_id uuid not null,
 primary key(organization_id,from_stage_id,to_stage_id),
 foreign key(organization_id,from_stage_id) references public.sales_pipeline_stages(organization_id,id),
 foreign key(organization_id,to_stage_id) references public.sales_pipeline_stages(organization_id,id),
 check(from_stage_id<>to_stage_id)
);
alter table public.sales_stage_transitions enable row level security;
revoke all on public.sales_stage_transitions from public,anon,authenticated,service_role;
grant select on public.sales_stage_transitions to authenticated;
create policy transition_read on public.sales_stage_transitions for select to authenticated
 using(gh_private.has_permission(organization_id,'sales.read'));
-- Intentionally no stage seeds or API transition configuration rights.

create table public.company_events (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 company_id uuid not null,
 actor_id uuid,
 resource text not null,
 record_id uuid not null,
 operation text not null,
 old_state jsonb,
 new_state jsonb not null,
 occurred_at timestamptz not null default clock_timestamp(),
 foreign key(organization_id,company_id) references public.crm_companies(organization_id,id)
);
create index company_events_timeline_idx on public.company_events(organization_id,company_id,occurred_at desc,id desc);
alter table public.company_events enable row level security;
revoke all on public.company_events from public,anon,authenticated,service_role;
grant select on public.company_events to authenticated;
create policy company_events_read on public.company_events for select to authenticated
 using(gh_private.has_permission(organization_id,'sales.read'));

create function gh_private.company_master_guard() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='UPDATE' then
  if (new.customer_check,new.contact_check,new.marketing_check) is distinct from
     (old.customer_check,old.contact_check,old.marketing_check) and
    not coalesce(gh_private.has_permission(new.organization_id,'management.write'),false) then
   raise exception 'Review authority required' using errcode='42501';
  end if;
  if new.status='OK' and (new.status,new.status_evidence) is distinct from (old.status,old.status_evidence)
    and not coalesce(gh_private.has_permission(new.organization_id,'management.write'),false) then
   raise exception 'Review authority required' using errcode='42501';
  end if;
  new.approval_revision:=old.approval_revision;
  if (new.name,new.municipality,new.website_domain,new.industry,new.uusimaa,new.employees,
      new.projects_over_3000,new.decision_maker_verified,new.status,new.status_evidence,
      new.customer_check,new.contact_check,new.marketing_check) is distinct from
     (old.name,old.municipality,old.website_domain,old.industry,old.uusimaa,old.employees,
      old.projects_over_3000,old.decision_maker_verified,old.status,old.status_evidence,
      old.customer_check,old.contact_check,old.marketing_check) then
   new.approval_revision:=old.approval_revision+1;
  end if;
  new.created_at:=old.created_at;
 end if;
 new.updated_at:=clock_timestamp();
 return new;
end $$;
revoke all on function gh_private.company_master_guard() from public,anon,authenticated,service_role;
create trigger company_master_guard before insert or update on public.crm_companies
 for each row execute function gh_private.company_master_guard();

-- One readiness predicate shared by queue, direct API and contact-history writes.
-- Invoker/RLS-bound: a caller without sales.read cannot inspect another tenant.
create function public.gh_crm_ready(p_org uuid,p_company uuid) returns boolean
language sql volatile security invoker set search_path='' as $$
 select coalesce(exists(
  select 1 from public.crm_companies c join public.prospects p
   on (p.organization_id,p.company_id)=(c.organization_id,c.id)
  join lateral (select r.* from public.prospect_reviews r
   where r.organization_id=p.organization_id and r.prospect_id=p.id
   order by r.created_at desc,r.id desc limit 1) review on true
  where c.organization_id=p_org and c.id=p_company and c.status='OK' and c.icp_score=100
   and c.customer_check='clear' and c.contact_check='clear' and c.marketing_check='clear'
   and review.decision='OK' and review.company_revision=c.approval_revision
   and exists(select 1 from public.memberships m join public.organizations o on o.id=m.organization_id
     where m.organization_id=c.organization_id and m.profile_id=c.assigned_to and m.status='active' and o.active)
   and not exists(select 1 from public.suppression_list s where (s.organization_id,s.company_id)=(c.organization_id,c.id))
   and not exists(select 1 from public.crm_intake_records s where s.organization_id=c.organization_id and s.source_kind='suppression'
    and (s.linked_company_id=c.id or s.business_id=c.business_id or (length(s.domain)>0 and s.domain=c.website_domain)
      or lower(regexp_replace(s.name,'[^[:alnum:]]','','g'))=lower(regexp_replace(c.name,'[^[:alnum:]]','','g'))))
   and (select count(*) from (select distinct on(v.criterion) v.criterion,v.result,v.created_at
     from public.prospect_verifications v where v.organization_id=p.organization_id and v.prospect_id=p.id
     order by v.criterion,v.created_at desc,v.id desc) latest
     where latest.result='confirmed' and latest.created_at<=review.created_at)=5
 ),false)
$$;
revoke all on function public.gh_crm_ready(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.gh_crm_ready(uuid,uuid) to authenticated;

-- Serialize eligibility-sensitive writes with company-row lock. Latest verification
-- or company edit invalidates prior review; caller must obtain a fresh decision.
create function gh_private.company_evidence_lock() returns trigger
language plpgsql security invoker set search_path='' as $$
declare c public.crm_companies%rowtype;
begin
 select c0.* into c from public.prospects p join public.crm_companies c0
  on(c0.organization_id,c0.id)=(p.organization_id,p.company_id)
  where p.organization_id=new.organization_id and p.id=new.prospect_id for update of c0;
 if not found then raise exception 'Resolved company required' using errcode='23514'; end if;
 new.created_at:=clock_timestamp();
 if tg_table_name='prospect_reviews' then
  if not coalesce(gh_private.has_permission(new.organization_id,'management.write'),false) then
   raise exception 'Review authority required' using errcode='42501';
  end if;
  new.company_revision:=c.approval_revision;
  if new.decision='OK' and (c.customer_check<>'clear' or c.contact_check<>'clear' or c.marketing_check<>'clear') then
   raise exception 'All eligibility checks must be explicitly clear' using errcode='23514';
  end if;
 end if;
 return new;
end $$;
revoke all on function gh_private.company_evidence_lock() from public,anon,authenticated,service_role;
create trigger company_evidence_lock before insert on public.prospect_reviews
 for each row execute function gh_private.company_evidence_lock();
create trigger company_evidence_lock before insert on public.prospect_verifications
 for each row execute function gh_private.company_evidence_lock();

create function gh_private.company_opportunity_guard() returns trigger
language plpgsql security invoker set search_path='' as $$
declare target_outcome text;
begin
 perform 1 from public.crm_companies where organization_id=new.organization_id and id=new.company_id for update;
 if tg_op='UPDATE' and new.stage_id is distinct from old.stage_id and not exists(
  select 1 from public.sales_stage_transitions where organization_id=new.organization_id
   and from_stage_id=old.stage_id and to_stage_id=new.stage_id) then
  raise exception 'Stage transition not configured' using errcode='23514';
 end if;
 select outcome into target_outcome from public.sales_pipeline_stages
  where organization_id=new.organization_id and id=new.stage_id and active;
 if target_outcome is null then raise exception 'Active stage required' using errcode='23514'; end if;
 if target_outcome='open' and (length(btrim(new.next_action))=0 or not public.gh_crm_ready(new.organization_id,new.company_id) or not exists(select 1 from public.crm_companies c where c.organization_id=new.organization_id and c.id=new.company_id and c.assigned_to=new.assigned_to)) then
  raise exception 'Current approval, eligibility and next action required' using errcode='23514';
 end if;
 if not exists(select 1 from public.memberships where organization_id=new.organization_id
   and profile_id=new.assigned_to and status='active') then
  raise exception 'Active owner required' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function gh_private.company_opportunity_guard() from public,anon,authenticated,service_role;
create trigger company_opportunity_guard before insert or update on public.sales_opportunities
 for each row execute function gh_private.company_opportunity_guard();

create function gh_private.company_contact_guard() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.kind in ('contact','followup') then
  perform 1 from public.crm_companies where organization_id=new.organization_id and id=new.company_id for update;
  if not public.gh_crm_ready(new.organization_id,new.company_id) then
   raise exception 'Current prospect approval required' using errcode='23514';
  end if;
 end if;
 return new;
end $$;
revoke all on function gh_private.company_contact_guard() from public,anon,authenticated,service_role;
create trigger company_contact_guard before insert on public.crm_contact_history
 for each row execute function gh_private.company_contact_guard();

-- Narrow audit writer: no client INSERT grant, no dynamic SQL or arbitrary table
-- writes. Captures only workflow metadata, not contact PII or research text.
create function gh_private.company_audit() returns trigger
language plpgsql security definer set search_path='' as $$
declare row_new jsonb:=to_jsonb(new); row_old jsonb; cid uuid; pid uuid;
begin
 if tg_op='UPDATE' then row_old:=to_jsonb(old); end if;
 if tg_table_name='crm_companies' then cid:=new.id;
 elsif tg_table_name in ('crm_contacts','crm_contact_history','sales_opportunities','suppression_list') then cid:=(row_new->>'company_id')::uuid;
 else
  if tg_table_name='prospects' then pid:=new.id; else pid:=(row_new->>'prospect_id')::uuid; end if;
  select company_id into cid from public.prospects where organization_id=new.organization_id and id=pid;
 end if;
 if cid is null then return new; end if;
 insert into public.company_events(organization_id,company_id,actor_id,resource,record_id,operation,old_state,new_state)
 values(new.organization_id,cid,auth.uid(),tg_table_name,new.id,tg_op,
  case when row_old is null then null else jsonb_build_object('status',row_old->'status','stage_id',row_old->'stage_id','assigned_to',row_old->'assigned_to','revision',row_old->'approval_revision') end,
  jsonb_build_object('status',row_new->'status','stage_id',row_new->'stage_id','assigned_to',row_new->'assigned_to','decision',row_new->'decision','criterion',row_new->'criterion','result',row_new->'result','revision',row_new->'approval_revision'));
 return new;
end $$;
revoke all on function gh_private.company_audit() from public,anon,authenticated,service_role;
do $$ declare t text; begin
 foreach t in array array['crm_companies','crm_contacts','crm_contact_history','prospects','prospect_research','prospect_verifications','prospect_reviews','sales_opportunities','sales_tasks','suppression_list'] loop
  execute format('create trigger company_audit after insert or update on public.%I for each row execute function gh_private.company_audit()',t);
 end loop;
end $$;

create view public.crm_contactable_companies with(security_invoker=true) as
 select c.* from public.crm_companies c where public.gh_crm_ready(c.organization_id,c.id);
create view public.crm_noncontactable_companies with(security_invoker=true) as
 select c.* from public.crm_companies c where c.status<>'ESTO' and not public.gh_crm_ready(c.organization_id,c.id);
create view public.crm_active_opportunities with(security_invoker=true) as
 select s.* from public.sales_opportunities s join public.sales_pipeline_stages stage
 on(stage.organization_id,stage.id)=(s.organization_id,s.stage_id)
 where stage.active and stage.outcome='open' and length(btrim(s.next_action))>0
  and exists(select 1 from public.crm_companies c where c.organization_id=s.organization_id and c.id=s.company_id and c.assigned_to=s.assigned_to)
  and public.gh_crm_ready(s.organization_id,s.company_id)
  and exists(select 1 from public.memberships m where m.organization_id=s.organization_id and m.profile_id=s.assigned_to and m.status='active');
revoke all on public.crm_contactable_companies,public.crm_noncontactable_companies,public.crm_active_opportunities from public,anon,authenticated,service_role;
grant select on public.crm_contactable_companies,public.crm_noncontactable_companies,public.crm_active_opportunities to authenticated;
commit;
