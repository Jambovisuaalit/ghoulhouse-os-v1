-- Candidate only. Bind one organization locally before enabling a dedicated login.
begin;
create role landing_receiver nologin;
create schema landing_sync;
revoke all on schema landing_sync from public;
grant usage on schema landing_sync to landing_receiver;

create table landing_sync.binding (
  singleton boolean primary key default true check(singleton),
  organization_id uuid unique not null references public.organizations
);
create table landing_sync.receipts (
  lead_id uuid primary key,
  organization_id uuid not null references landing_sync.binding(organization_id),
  intake_id uuid unique not null,
  foreign key(organization_id,intake_id)
    references public.crm_intake_records(organization_id,id) deferrable initially deferred
);
revoke all on all tables in schema landing_sync from public,anon,authenticated,service_role,landing_receiver;

create function landing_sync.receive_landing_lead_v1(p_id uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  org uuid;
  receipt uuid;
begin
  if p_id is null or p_data is null or jsonb_typeof(p_data)<>'object'
    or octet_length(p_data::text)>32768
    or p_data - array['company','name','email','phone','intent','service','profile',
                       'website','instagram','message','no_profile'] <> '{}'::jsonb
    or exists(select from jsonb_each(p_data) where
      jsonb_typeof(value) not in ('string','null') and
      not (key='no_profile' and jsonb_typeof(value)='boolean'))
    or coalesce(length(trim(p_data->>'company')),0) not between 1 and 120
    or coalesce(length(trim(p_data->>'name')),0) not between 1 and 120
    or coalesce(trim(p_data->>'email'),'')='' and coalesce(trim(p_data->>'phone'),'')=''
  then raise exception 'invalid lead' using errcode='22023'; end if;

  select organization_id into strict org from landing_sync.binding for share;
  insert into landing_sync.receipts values(p_id, org, gen_random_uuid())
    on conflict (lead_id) do nothing returning intake_id into receipt;
  if found then
    insert into public.crm_intake_records
      (id,organization_id,source_name,source_version,source_row,source_kind,name,review_status,raw_record)
    values(receipt,org,'ghoulhouse.fi', 'landing-v1/'||p_id,0,'prospect',
           trim(p_data->>'company'),'HOLD',p_data);
  elsif not exists (
    select from landing_sync.receipts r join public.crm_intake_records i on i.id=r.intake_id
    where r.lead_id=p_id and r.organization_id=org and i.raw_record=p_data
  ) then raise exception 'conflicting replay' using errcode='22023';
  end if;
  return p_id;
end $$;
revoke all on function landing_sync.receive_landing_lead_v1(uuid,jsonb)
  from public,anon,authenticated,service_role;
grant execute on function landing_sync.receive_landing_lead_v1(uuid,jsonb) to landing_receiver;
commit;
