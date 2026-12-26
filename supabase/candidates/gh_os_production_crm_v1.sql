-- GH_OS_PRODUCTION_CRM_V1: additive candidate; generate migration with Supabase CLI before applying.
begin;

create function gh_private.crm_valid_business_id(value text)
returns boolean language sql immutable strict security invoker set search_path = '' as $$
  select case when value ~ '^[0-9]{7}-[0-9]$' then
    (select case when r = 0 then 0 when r = 1 then -1 else 11 - r end =
      substring(value,9,1)::integer
     from (select (
       substring(value,1,1)::integer * 7 + substring(value,2,1)::integer * 9 +
       substring(value,3,1)::integer * 10 + substring(value,4,1)::integer * 5 +
       substring(value,5,1)::integer * 8 + substring(value,6,1)::integer * 4 +
       substring(value,7,1)::integer * 2) % 11 as r) sums)
  else false end;
$$;
revoke all on function gh_private.crm_valid_business_id(text) from public, anon, authenticated, service_role;
grant execute on function gh_private.crm_valid_business_id(text) to authenticated;

create table public.crm_companies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  business_id text not null check (gh_private.crm_valid_business_id(business_id)),
  name text not null check (length(btrim(name)) between 1 and 200),
  municipality text not null default '' check (length(municipality) <= 120),
  industry text not null default 'unknown' check (industry in ('remodeling','other','unknown')),
  uusimaa boolean not null default false,
  employees integer check (employees between 0 and 1000000),
  projects_over_3000 boolean not null default false,
  decision_maker_verified boolean not null default false,
  icp_score integer generated always as (
    (case when industry='remodeling' then 20 else 0 end) +
    (case when uusimaa then 20 else 0 end) +
    (case when employees between 2 and 10 then 20 else 0 end) +
    (case when projects_over_3000 then 20 else 0 end) +
    (case when decision_maker_verified then 20 else 0 end)
  ) stored,
  status text not null default 'EPÄSELVÄ' check (status in ('OK','HOLD','ESTO','EPÄSELVÄ')),
  status_evidence text not null default '' check (length(status_evidence) <= 1000),
  assigned_to uuid,
  next_action text not null default '' check (length(next_action) <= 500),
  created_at timestamptz not null default now(),
  unique (organization_id, business_id),
  unique (organization_id, id),
  foreign key (organization_id, assigned_to) references public.memberships(organization_id, profile_id),
  check (status not in ('OK','ESTO') or length(btrim(status_evidence)) > 0)
);

create index crm_queue_idx on public.crm_companies(organization_id, assigned_to, icp_score)
  where status='OK';

create table public.crm_contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  name text not null check (length(btrim(name)) between 1 and 200),
  title text not null default '' check (length(title) <= 120),
  email text not null default '' check (length(email) <= 254),
  phone text not null default '' check (length(phone) <= 50),
  created_at timestamptz not null default now(),
  foreign key (organization_id, company_id) references public.crm_companies(organization_id,id)
);
create index crm_contacts_company_idx on public.crm_contacts(organization_id,company_id);

create table public.crm_contact_history (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  actor_id uuid not null default auth.uid(),
  kind text not null check (kind in ('contact','followup','history','opt_out')),
  channel text not null check (channel in ('phone','email','whatsapp','other')),
  note text not null check (length(btrim(note)) between 1 and 1000),
  occurred_at timestamptz not null default now(),
  foreign key (organization_id, company_id) references public.crm_companies(organization_id,id),
  foreign key (organization_id, actor_id) references public.memberships(organization_id,profile_id)
);
create index crm_history_company_idx on public.crm_contact_history(organization_id,company_id,occurred_at desc);

create table public.crm_import_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  actor_id uuid not null default auth.uid(),
  inserted_count integer not null check (inserted_count between 0 and 50),
  duplicate_ids text[] not null check (cardinality(duplicate_ids) <= 50),
  created_at timestamptz not null default now(),
  foreign key (organization_id, actor_id) references public.memberships(organization_id,profile_id)
);
create index crm_import_reports_org_idx on public.crm_import_reports(organization_id,created_at desc);

-- Shared company register, separate personal queue. Authorization uses the existing live membership predicate.
do $$
declare t text;
begin
  foreach t in array array['crm_companies','crm_contacts','crm_contact_history','crm_import_reports'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role',t);
    execute format('grant select on table public.%I to authenticated',t);
    execute format('create policy crm_read on public.%I for select to authenticated using (gh_private.has_permission(organization_id,''sales.read''))',t);
  end loop;
end;
$$;

grant insert (organization_id,business_id,name,municipality,industry,uusimaa,employees,projects_over_3000,decision_maker_verified)
  on public.crm_companies to authenticated;
grant update (name,municipality,industry,uusimaa,employees,projects_over_3000,decision_maker_verified,status,status_evidence,assigned_to,next_action)
  on public.crm_companies to authenticated;
grant insert (organization_id,company_id,name,title,email,phone) on public.crm_contacts to authenticated;
grant update (name,title,email,phone) on public.crm_contacts to authenticated;
grant insert (organization_id,company_id,kind,channel,note) on public.crm_contact_history to authenticated;
grant insert (organization_id,inserted_count,duplicate_ids) on public.crm_import_reports to authenticated;

create policy crm_company_create on public.crm_companies for insert to authenticated
  with check (gh_private.has_permission(organization_id,'sales.read')
    and gh_private.has_permission(organization_id,'sales.create')
    and status='EPÄSELVÄ' and assigned_to is null);
create policy crm_company_update on public.crm_companies for update to authenticated
  using (gh_private.has_permission(organization_id,'sales.update') and gh_private.has_permission(organization_id,'sales.read'))
  with check (gh_private.has_permission(organization_id,'sales.update') and gh_private.has_permission(organization_id,'sales.read'));
create policy crm_contact_create on public.crm_contacts for insert to authenticated
  with check (gh_private.has_permission(organization_id,'sales.create') and gh_private.has_permission(organization_id,'sales.read'));
create policy crm_contact_update on public.crm_contacts for update to authenticated
  using (gh_private.has_permission(organization_id,'sales.update') and gh_private.has_permission(organization_id,'sales.read'))
  with check (gh_private.has_permission(organization_id,'sales.update') and gh_private.has_permission(organization_id,'sales.read'));
create policy crm_history_append on public.crm_contact_history for insert to authenticated
  with check (actor_id=auth.uid() and gh_private.has_permission(organization_id,'sales.update')
    and gh_private.has_permission(organization_id,'sales.read'));
create policy crm_import_append on public.crm_import_reports for insert to authenticated
  with check (actor_id=auth.uid() and gh_private.has_permission(organization_id,'sales.create')
    and gh_private.has_permission(organization_id,'sales.read'));

-- Never allow another salesperson to take an already assigned company or lift an opt-out.
create function gh_private.crm_guard_company() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old.status='ESTO' and new.status <> 'ESTO' then
    raise exception 'Marketing opt-out cannot be removed by ordinary CRM actions' using errcode='23514';
  end if;
  if old.assigned_to is distinct from new.assigned_to then
    if (old.assigned_to is not null and old.assigned_to is distinct from auth.uid())
      or (new.assigned_to is not null and new.assigned_to is distinct from auth.uid()) then
      raise exception 'Queue assignment is not owned by caller' using errcode='42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function gh_private.crm_guard_company() from public, anon, authenticated, service_role;
create trigger crm_guard_company before update on public.crm_companies
  for each row execute function gh_private.crm_guard_company();

-- The history and its suppression effect commit together. Even direct Data API writes cannot bypass it.
create function gh_private.crm_history_effect() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare current_company public.crm_companies%rowtype;
begin
  select * into current_company from public.crm_companies
    where organization_id=new.organization_id and id=new.company_id for update;
  if not found then raise exception 'Company not accessible' using errcode='42501'; end if;
  if new.kind in ('contact','followup') and
     (current_company.status <> 'OK' or current_company.icp_score <> 100 or current_company.assigned_to is distinct from auth.uid()) then
    raise exception 'Company is not in this seller queue' using errcode='42501';
  end if;
  if new.kind='opt_out' then
    update public.crm_companies set status='ESTO',status_evidence=new.note
      where organization_id=new.organization_id and id=new.company_id;
  elsif current_company.status <> 'ESTO' then
    update public.crm_companies set status='HOLD',status_evidence=new.note
      where organization_id=new.organization_id and id=new.company_id;
  end if;
  return new;
end;
$$;
revoke all on function gh_private.crm_history_effect() from public, anon, authenticated, service_role;
create trigger crm_history_effect after insert on public.crm_contact_history
  for each row execute function gh_private.crm_history_effect();

-- A bounded import is atomic and never modifies existing companies, even when submitted directly to the API.
create function public.gh_crm_import(p_org uuid, p_rows jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare item jsonb; inserted integer := 0; duplicates text[] := array[]::text[]; report_id uuid; changed integer;
begin
  if not gh_private.has_permission(p_org,'sales.read') or not gh_private.has_permission(p_org,'sales.create') then
    raise exception 'Access denied' using errcode='42501';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 50
     or octet_length(p_rows::text)>40000 then raise exception 'Invalid import'; end if;
  for item in select value from jsonb_array_elements(p_rows) loop
    insert into public.crm_companies(organization_id,business_id,name,municipality)
      values(p_org,item->>'business_id',item->>'name',coalesce(item->>'municipality',''))
      on conflict (organization_id,business_id) do nothing;
    get diagnostics changed = row_count;
    if changed=1 then inserted := inserted+1;
    else duplicates := array_append(duplicates,item->>'business_id'); end if;
  end loop;
  insert into public.crm_import_reports(organization_id,inserted_count,duplicate_ids)
    values(p_org,inserted,duplicates) returning id into report_id;
  return report_id;
end;
$$;
revoke all on function public.gh_crm_import(uuid,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.gh_crm_import(uuid,jsonb) to authenticated;
commit;
