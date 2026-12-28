-- Preserve source-only prospects and suppression evidence without fabricating business IDs.
begin;
alter table public.crm_companies add column website_domain text not null default ''
  check (length(website_domain)<=253 and website_domain=lower(btrim(website_domain)));
grant update(website_domain) on public.crm_companies to authenticated;

create table public.crm_intake_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  source_name text not null check(length(source_name) between 1 and 200),
  source_version text not null check(length(source_version) between 1 and 100),
  source_row integer not null check(source_row>=0),
  source_kind text not null check(source_kind in ('prospect','suppression')),
  name text not null check(length(btrim(name)) between 1 and 200),
  business_id text check(business_id is null or gh_private.crm_valid_business_id(business_id)),
  domain text not null default '' check(length(domain)<=253 and domain=lower(btrim(domain))),
  review_status text not null check(review_status in ('EPÄSELVÄ','HOLD','ESTO')),
  raw_record jsonb not null check(jsonb_typeof(raw_record)='object'),
  linked_company_id uuid,
  created_at timestamptz not null default now(),
  unique(organization_id,source_name,source_version,source_row),
  foreign key(organization_id,linked_company_id) references public.crm_companies(organization_id,id)
);
create index crm_intake_org_kind_idx on public.crm_intake_records(organization_id,source_kind,review_status);
create index crm_intake_org_business_idx on public.crm_intake_records(organization_id,business_id) where business_id is not null;
create index crm_intake_org_company_idx on public.crm_intake_records(organization_id,linked_company_id) where linked_company_id is not null;
alter table public.crm_intake_records enable row level security;
revoke all on public.crm_intake_records from public,anon,authenticated,service_role;
-- Raw sources (including reconciliation notes and URLs) are restricted to the database operator.
grant select(id,organization_id,source_kind,name,business_id,domain,review_status,linked_company_id,created_at)
  on public.crm_intake_records to authenticated;
create policy crm_intake_read on public.crm_intake_records for select to authenticated
  using(gh_private.has_permission(organization_id,'sales.read'));

create function gh_private.crm_intake_suppression_guard() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.status='OK' and exists(
    select 1 from public.crm_intake_records r
    where r.organization_id=new.organization_id and r.source_kind='suppression'
      and (r.linked_company_id=new.id or r.business_id=new.business_id
        or (length(r.domain)>0 and r.domain=new.website_domain)
        or lower(regexp_replace(r.name,'[^[:alnum:]]','','g'))=
           lower(regexp_replace(new.name,'[^[:alnum:]]','','g')))
  ) then
    raise exception 'Unresolved or blocked suppression evidence' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function gh_private.crm_intake_suppression_guard() from public,anon,authenticated,service_role;
create trigger crm_intake_suppression_guard before insert or update on public.crm_companies
  for each row execute function gh_private.crm_intake_suppression_guard();
commit;

