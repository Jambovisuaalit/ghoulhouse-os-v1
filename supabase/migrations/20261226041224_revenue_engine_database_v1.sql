-- GH_OS_REVENUE_ENGINE_DATABASE_V1. Forward-only. Do not deploy before approval.
-- Reuse the production CRM register, contacts and contact history.
begin;
alter table public.crm_contacts add constraint crm_contacts_org_id_unique unique (organization_id,id);
alter table public.crm_intake_records add constraint crm_intake_org_id_unique unique (organization_id,id);

create table public.company_contacts (
 organization_id uuid not null,
 company_id uuid not null,
 contact_id uuid not null,
 created_at timestamptz not null default now(),
 primary key (organization_id,company_id,contact_id),
 foreign key (organization_id,company_id) references public.crm_companies(organization_id,id),
 foreign key (organization_id,contact_id) references public.crm_contacts(organization_id,id)
);
create index company_contacts_contact_idx on public.company_contacts(organization_id,contact_id);
create table public.prospects (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id),
 company_id uuid,
 intake_record_id uuid,
 assigned_to uuid default auth.uid(),
 next_action text not null default '' check (length(next_action)<=500),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (organization_id,id),
 unique (organization_id,id,company_id),
 unique (organization_id,company_id),
 unique (organization_id,intake_record_id),
 foreign key (organization_id,company_id) references public.crm_companies(organization_id,id),
 foreign key (organization_id,intake_record_id) references public.crm_intake_records(organization_id,id),
 foreign key (organization_id,assigned_to) references public.memberships(organization_id,profile_id),
 check (company_id is not null or intake_record_id is not null)
);
create index prospects_queue_idx on public.prospects(organization_id,assigned_to,updated_at);

create table public.prospect_research (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 prospect_id uuid not null,
 actor_id uuid not null default auth.uid(),
 source_url text not null check (length(source_url)<=2000 and source_url ~ '^https?://[^[:space:]]+$'),
 finding text not null check (length(btrim(finding)) between 1 and 2000),
 created_at timestamptz not null default now(),
 unique (organization_id,prospect_id,id),
 foreign key (organization_id,prospect_id) references public.prospects(organization_id,id),
 foreign key (organization_id,actor_id) references public.memberships(organization_id,profile_id)
);
create index prospect_research_timeline_idx on public.prospect_research(organization_id,prospect_id,created_at desc);

create table public.prospect_verifications (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 prospect_id uuid not null,
 research_id uuid not null,
 actor_id uuid not null default auth.uid(),
 criterion text not null check (criterion in ('industry','region','employee_count','project_value','decision_maker')),
 result text not null check (result in ('confirmed','rejected','unknown')),
 note text not null check (length(btrim(note)) between 1 and 1000),
 created_at timestamptz not null default clock_timestamp(),
 foreign key (organization_id,prospect_id,research_id) references public.prospect_research(organization_id,prospect_id,id),
 foreign key (organization_id,actor_id) references public.memberships(organization_id,profile_id)
);
create index prospect_verifications_latest_idx on public.prospect_verifications(organization_id,prospect_id,criterion,created_at desc,id desc);

create table public.prospect_reviews (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 prospect_id uuid not null,
 actor_id uuid not null default auth.uid(),
 decision text not null check (decision in ('OK','HOLD','ESTO','EPÄSELVÄ')),
 reason text not null check (length(btrim(reason)) between 1 and 1000),
 created_at timestamptz not null default clock_timestamp(),
 foreign key (organization_id,prospect_id) references public.prospects(organization_id,id),
 foreign key (organization_id,actor_id) references public.memberships(organization_id,profile_id)
);
create index prospect_reviews_latest_idx on public.prospect_reviews(organization_id,prospect_id,created_at desc,id desc);

-- Company-level durable suppression. Unresolved name/domain-only evidence remains
-- in crm_intake_records, where the existing suppression guard already evaluates it.
create table public.suppression_list (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 company_id uuid not null,
 actor_id uuid default auth.uid(),
 reason text not null check (length(btrim(reason)) between 1 and 1000),
 created_at timestamptz not null default now(),
 unique (organization_id,company_id),
 foreign key (organization_id,company_id) references public.crm_companies(organization_id,id),
 foreign key (organization_id,actor_id) references public.memberships(organization_id,profile_id)
);

create table public.sales_pipeline_stages (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id),
 code text not null check (code ~ '^[a-z][a-z0-9_]{0,39}$'),
 label text not null check (length(btrim(label)) between 1 and 100),
 position integer not null check (position>=0),
 outcome text not null default 'open' check (outcome in ('open','won','lost')),
 active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (organization_id,id),
 unique (organization_id,code),
 unique (organization_id,position)
);

create table public.sales_opportunities (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 prospect_id uuid not null,
 company_id uuid not null,
 stage_id uuid not null,
 assigned_to uuid not null default auth.uid(),
 title text not null check (length(btrim(title)) between 1 and 200),
 estimated_monthly_value_cents bigint check (estimated_monthly_value_cents between 0 and 1000000000),
 currency text not null default 'EUR' check (currency='EUR'),
 next_action text not null default '' check (length(next_action)<=500),
 expected_close_on date,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (organization_id,id),
 unique (organization_id,company_id,id),
 unique (organization_id,prospect_id,id),
 foreign key (organization_id,prospect_id,company_id) references public.prospects(organization_id,id,company_id),
 foreign key (organization_id,stage_id) references public.sales_pipeline_stages(organization_id,id),
 foreign key (organization_id,assigned_to) references public.memberships(organization_id,profile_id)
);
create index sales_opportunities_queue_idx on public.sales_opportunities(organization_id,assigned_to,stage_id);
create index sales_opportunities_stage_idx on public.sales_opportunities(organization_id,stage_id);

create table public.sales_tasks (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 prospect_id uuid not null,
 opportunity_id uuid,
 assigned_to uuid not null default auth.uid(),
 title text not null check (length(btrim(title)) between 1 and 200),
 due_at timestamptz,
 status text not null default 'open' check (status in ('open','done','cancelled')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key (organization_id,prospect_id) references public.prospects(organization_id,id),
 foreign key (organization_id,prospect_id,opportunity_id) references public.sales_opportunities(organization_id,prospect_id,id),
 foreign key (organization_id,assigned_to) references public.memberships(organization_id,profile_id)
);
create index sales_tasks_queue_idx on public.sales_tasks(organization_id,assigned_to,status,due_at);
create index sales_tasks_prospect_idx on public.sales_tasks(organization_id,prospect_id,opportunity_id);

alter table public.crm_contact_history add column opportunity_id uuid;
alter table public.crm_contact_history add constraint crm_history_opportunity_fk
 foreign key (organization_id,company_id,opportunity_id) references public.sales_opportunities(organization_id,company_id,id);
create index crm_history_opportunity_idx on public.crm_contact_history(organization_id,company_id,opportunity_id)
 where opportunity_id is not null;
grant insert(opportunity_id) on public.crm_contact_history to authenticated;

-- Three read-only API aliases, no duplicate data; underlying RLS and privileges apply.
create view public.companies with (security_invoker=true) as select * from public.crm_companies;
create view public.contacts with (security_invoker=true) as select * from public.crm_contacts;
create view public.sales_activities with (security_invoker=true) as select * from public.crm_contact_history;
revoke all on public.companies,public.contacts,public.sales_activities from public,anon,authenticated,service_role;
grant select on public.companies,public.contacts,public.sales_activities to authenticated;

do $$
declare t text;
begin
 foreach t in array array['company_contacts','prospects','prospect_research','prospect_verifications','prospect_reviews','suppression_list','sales_pipeline_stages','sales_opportunities','sales_tasks'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy revenue_read on public.%I for select to authenticated using (gh_private.has_permission(organization_id,''sales.read''))',t);
 end loop;
 foreach t in array array['prospects','sales_pipeline_stages','sales_opportunities','sales_tasks'] loop
  execute format('create trigger touch_updated_at before update on public.%I for each row execute function gh_private.touch_updated_at()',t);
 end loop;
end $$;

grant insert(organization_id,company_id,contact_id) on public.company_contacts to authenticated;
grant insert(organization_id,company_id,intake_record_id,next_action) on public.prospects to authenticated;
grant update(company_id,intake_record_id,assigned_to,next_action) on public.prospects to authenticated;
grant insert(organization_id,prospect_id,source_url,finding) on public.prospect_research to authenticated;
grant insert(organization_id,prospect_id,research_id,criterion,result,note) on public.prospect_verifications to authenticated;
grant insert(organization_id,prospect_id,decision,reason) on public.prospect_reviews to authenticated;
grant insert(organization_id,company_id,reason) on public.suppression_list to authenticated;
grant insert(organization_id,prospect_id,company_id,stage_id,title,estimated_monthly_value_cents,next_action,expected_close_on) on public.sales_opportunities to authenticated;
grant update(stage_id,title,estimated_monthly_value_cents,next_action,expected_close_on) on public.sales_opportunities to authenticated;
grant insert(organization_id,prospect_id,opportunity_id,title,due_at) on public.sales_tasks to authenticated;
grant update(title,due_at,status) on public.sales_tasks to authenticated;
-- Pipeline catalog is read-only to API roles. Operator seeds approved stages per tenant.

create policy revenue_link_insert on public.company_contacts for insert to authenticated
 with check (gh_private.has_permission(organization_id,'sales.read') and gh_private.has_permission(organization_id,'sales.create'));
create policy revenue_prospect_insert on public.prospects for insert to authenticated
 with check (assigned_to=auth.uid() and gh_private.has_permission(organization_id,'sales.read') and gh_private.has_permission(organization_id,'sales.create'));
create policy revenue_prospect_update on public.prospects for update to authenticated
 using (gh_private.has_permission(organization_id,'sales.read') and gh_private.has_permission(organization_id,'sales.update') and (assigned_to is null or assigned_to=auth.uid()))
 with check (gh_private.has_permission(organization_id,'sales.read') and gh_private.has_permission(organization_id,'sales.update') and assigned_to=auth.uid());
do $$
declare t text;
begin
 foreach t in array array['prospect_research','prospect_verifications'] loop
  execute format('create policy revenue_evidence_append on public.%I for insert to authenticated with check (actor_id=auth.uid() and gh_private.has_permission(organization_id,''sales.read'') and gh_private.has_permission(organization_id,''sales.create''))',t);
 end loop;
end $$;
create policy revenue_review_append on public.prospect_reviews for insert to authenticated
 with check (actor_id=auth.uid() and gh_private.has_permission(organization_id,'sales.read') and gh_private.has_permission(organization_id,'management.write'));
create policy revenue_suppression_append on public.suppression_list for insert to authenticated
 with check (actor_id=auth.uid() and gh_private.has_permission(organization_id,'sales.read') and gh_private.has_permission(organization_id,'sales.update'));
do $$
declare t text;
begin
 foreach t in array array['sales_opportunities','sales_tasks'] loop
  execute format('create policy revenue_owned_insert on public.%I for insert to authenticated with check (assigned_to=auth.uid() and gh_private.has_permission(organization_id,''sales.read'') and gh_private.has_permission(organization_id,''sales.create''))',t);
  execute format('create policy revenue_owned_update on public.%I for update to authenticated using (assigned_to=auth.uid() and gh_private.has_permission(organization_id,''sales.read'') and gh_private.has_permission(organization_id,''sales.update'')) with check (assigned_to=auth.uid() and gh_private.has_permission(organization_id,''sales.read'') and gh_private.has_permission(organization_id,''sales.update''))',t);
 end loop;
end $$;

-- Existing primary-company relation stays canonical. Additional links share the organization.
insert into public.company_contacts(organization_id,company_id,contact_id)
 select organization_id,company_id,id from public.crm_contacts;
create function gh_private.revenue_link_primary_contact() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 insert into public.company_contacts(organization_id,company_id,contact_id)
 values(new.organization_id,new.company_id,new.id) on conflict do nothing;
 return new;
end $$;
revoke all on function gh_private.revenue_link_primary_contact() from public,anon,authenticated,service_role;
create trigger revenue_link_primary_contact after insert on public.crm_contacts
 for each row execute function gh_private.revenue_link_primary_contact();

create function gh_private.revenue_guard_prospect() returns trigger
 language plpgsql security invoker set search_path='' as $$
declare src record;
begin
 if tg_op='UPDATE' and old.company_id is not null and old.company_id is distinct from new.company_id then
  raise exception 'Verified company link is immutable' using errcode='23514';
 end if;
 if tg_op='UPDATE' and old.intake_record_id is not null and old.intake_record_id is distinct from new.intake_record_id then
  raise exception 'Intake provenance is immutable' using errcode='23514';
 end if;
 if new.intake_record_id is not null then
  select source_kind,linked_company_id,business_id into src from public.crm_intake_records
   where organization_id=new.organization_id and id=new.intake_record_id;
  if not found or src.source_kind<>'prospect' or (src.linked_company_id is not null and src.linked_company_id is distinct from new.company_id) then
   raise exception 'Invalid prospect intake link' using errcode='23514';
  end if;
  if src.business_id is not null and new.company_id is not null and not exists(
   select 1 from public.crm_companies c where c.organization_id=new.organization_id and c.id=new.company_id and c.business_id=src.business_id
  ) then raise exception 'Intake business ID disagrees with company' using errcode='23514'; end if;
 end if;
 return new;
end $$;
revoke all on function gh_private.revenue_guard_prospect() from public,anon,authenticated,service_role;
create trigger revenue_guard_prospect before insert or update on public.prospects
 for each row execute function gh_private.revenue_guard_prospect();

-- Backfill only existing canonical company IDs, no new identification or eligibility claims.
insert into public.prospects(organization_id,company_id,assigned_to)
 select organization_id,id,assigned_to from public.crm_companies;

-- Existing CRM restrictions remain in force. New opt-outs atomically set ESTO.
insert into public.suppression_list(organization_id,company_id,actor_id,reason)
 select organization_id,id,null,status_evidence from public.crm_companies where status='ESTO';
create function gh_private.revenue_apply_suppression() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 update public.crm_companies set status='ESTO',status_evidence=new.reason
 where organization_id=new.organization_id and id=new.company_id and status<>'ESTO';
 -- The FK guarantees the company exists; explicitly verify it is visible and blocked.
 if not exists(select 1 from public.crm_companies where organization_id=new.organization_id and id=new.company_id and status='ESTO') then
  raise exception 'Suppression must block company' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function gh_private.revenue_apply_suppression() from public,anon,authenticated,service_role;
create trigger revenue_apply_suppression after insert on public.suppression_list
 for each row execute function gh_private.revenue_apply_suppression();

-- Keep the new register synchronized with opt-outs through the legacy CRM pathway.
create function gh_private.revenue_capture_legacy_suppression() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 if new.status='ESTO' then
  insert into public.suppression_list(organization_id,company_id,reason)
   values(new.organization_id,new.id,new.status_evidence) on conflict (organization_id,company_id) do nothing;
 end if;
 return new;
end $$;
revoke all on function gh_private.revenue_capture_legacy_suppression() from public,anon,authenticated,service_role;
create trigger revenue_capture_legacy_suppression after insert or update of status on public.crm_companies
 for each row execute function gh_private.revenue_capture_legacy_suppression();

-- Review approval is not an outbound action. Require all five latest confirmations,
-- a verified existing CRM row and no unresolved suppression evidence.
create function gh_private.revenue_guard_review() returns trigger
 language plpgsql security invoker set search_path='' as $$
declare c record; confirmed integer;
begin
 if new.decision='ESTO' and not exists(
  select 1 from public.prospects p join public.crm_companies c0
   on (c0.organization_id,c0.id)=(p.organization_id,p.company_id)
   where p.organization_id=new.organization_id and p.id=new.prospect_id and c0.status='ESTO'
 ) then raise exception 'Record company suppression before ESTO review' using errcode='23514'; end if;
 if new.decision<>'OK' then return new; end if;
 select c0.* into c from public.prospects p join public.crm_companies c0
  on (c0.organization_id,c0.id)=(p.organization_id,p.company_id)
  where p.organization_id=new.organization_id and p.id=new.prospect_id;
 if not found or c.status<>'OK' or c.icp_score<>100 or exists(
  select 1 from public.crm_intake_records r
   where r.organization_id=c.organization_id and r.source_kind='suppression'
   and (r.linked_company_id=c.id or r.business_id=c.business_id
    or (length(r.domain)>0 and r.domain=c.website_domain)
    or lower(regexp_replace(r.name,'[^[:alnum:]]','','g'))=lower(regexp_replace(c.name,'[^[:alnum:]]','','g')))
 ) then raise exception 'Company is not eligible for review approval' using errcode='23514'; end if;
 select count(*) into confirmed from (
  select distinct on (criterion) criterion,result from public.prospect_verifications
   where organization_id=new.organization_id and prospect_id=new.prospect_id
   order by criterion,created_at desc,id desc
 ) latest where result='confirmed';
 if confirmed<>5 then raise exception 'Five current confirmations required' using errcode='23514'; end if;
 return new;
end $$;
revoke all on function gh_private.revenue_guard_review() from public,anon,authenticated,service_role;
create trigger revenue_guard_review before insert on public.prospect_reviews
 for each row execute function gh_private.revenue_guard_review();

create function gh_private.revenue_guard_opportunity() returns trigger
 language plpgsql security invoker set search_path='' as $$
declare c record; decision_now text; confirmed integer;
begin
 if tg_op='INSERT' or new.stage_id is distinct from old.stage_id then
  if not exists(select 1 from public.sales_pipeline_stages where organization_id=new.organization_id and id=new.stage_id and active) then
   raise exception 'Active stage required' using errcode='23514';
  end if;
 end if;
 if tg_op='INSERT' then
  select * into c from public.crm_companies where organization_id=new.organization_id and id=new.company_id;
  select decision into decision_now from public.prospect_reviews where organization_id=new.organization_id and prospect_id=new.prospect_id order by created_at desc,id desc limit 1;
  select count(*) into confirmed from (
   select distinct on (criterion) criterion,result from public.prospect_verifications
    where organization_id=new.organization_id and prospect_id=new.prospect_id
    order by criterion,created_at desc,id desc
  ) latest where result='confirmed';
  if confirmed<>5 or c.id is null or c.assigned_to is distinct from new.assigned_to or c.status <> 'OK' or c.icp_score<>100 or decision_now is distinct from 'OK' or exists(
   select 1 from public.crm_intake_records r where r.organization_id=c.organization_id and r.source_kind='suppression'
    and (r.linked_company_id=c.id or r.business_id=c.business_id
      or (length(r.domain)>0 and r.domain=c.website_domain)
      or lower(regexp_replace(r.name,'[^[:alnum:]]','','g'))=lower(regexp_replace(c.name,'[^[:alnum:]]','','g')))
  ) then raise exception 'Approved, assigned and eligible company required' using errcode='23514'; end if;
 end if;
 return new;
end $$;
revoke all on function gh_private.revenue_guard_opportunity() from public,anon,authenticated,service_role;
create trigger revenue_guard_opportunity before insert or update on public.sales_opportunities
 for each row execute function gh_private.revenue_guard_opportunity();

-- No implicit pipeline seed, price, outbound action or user activation.
commit;
