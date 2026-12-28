-- Candidate only: no imported data, autoapproval or production execution.
begin;
create table public.crm_intake_identity_events (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 intake_id uuid not null,
 company_id uuid not null,
 actor_id uuid not null default auth.uid(),
 business_id text not null check(gh_private.crm_valid_business_id(business_id)),
 official_name text not null check(length(btrim(official_name)) between 1 and 200),
 source_ref text not null check(length(btrim(source_ref)) between 8 and 500),
 review_note text not null check(length(btrim(review_note)) between 10 and 1000),
 verified_at timestamptz not null default clock_timestamp(),
 unique(organization_id,intake_id),
 foreign key(organization_id,company_id) references public.crm_companies(organization_id,id),
 foreign key(organization_id,actor_id) references public.memberships(organization_id,profile_id),
 foreign key(intake_id) references public.crm_intake_records(id)
);
create index crm_intake_identity_company_idx on public.crm_intake_identity_events(organization_id,company_id);
alter table public.crm_intake_identity_events enable row level security;
revoke all on public.crm_intake_identity_events from public,anon,authenticated,service_role;
grant select on public.crm_intake_identity_events to authenticated;
create policy identity_read on public.crm_intake_identity_events for select to authenticated
 using(gh_private.has_permission(organization_id,'sales.read'));
create function gh_private.intake_identity_immutable() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'Identity verification history is append only' using errcode='23514';end $$;
revoke all on function gh_private.intake_identity_immutable() from public,anon,authenticated,service_role;
create trigger intake_identity_immutable before update or delete on public.crm_intake_identity_events for each row execute function gh_private.intake_identity_immutable();

create view public.crm_intake_research with(security_invoker=true) as
 select r.id,r.organization_id,r.source_kind,r.name,r.business_id,r.domain,r.review_status,r.linked_company_id,r.created_at,
 case when r.source_kind='suppression' or r.review_status='ESTO' or exists(select 1 from public.crm_intake_records s where s.organization_id=r.organization_id
   and (s.source_kind='suppression' or s.review_status='ESTO') and
   (s.business_id=r.business_id or (length(r.domain)>0 and s.domain=r.domain) or
    lower(regexp_replace(s.name,'[^[:alnum:]]','','g'))=lower(regexp_replace(r.name,'[^[:alnum:]]','','g')))) or exists(
   select 1 from public.crm_companies c where c.organization_id=r.organization_id and c.id=r.linked_company_id and c.status='ESTO') then 'blocked'
 when r.linked_company_id is not null then 'linked'
 when r.business_id is null then 'unidentified' else 'verify' end as bucket
 from public.crm_intake_records r;
revoke all on public.crm_intake_research from public,anon,authenticated,service_role;
grant select on public.crm_intake_research to authenticated;

create function public.gh_crm_intake_identity(p_org uuid,p_intake uuid,p_business_id text,p_official_name text,p_source_ref text,p_note text,p_expected jsonb,p_attested boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare r public.crm_intake_records%rowtype;c public.crm_companies%rowtype;e public.crm_intake_identity_events%rowtype;bid text;official text;expected jsonb;
begin
 if auth.uid() is null or not coalesce(gh_private.has_permission(p_org,'sales.read'),false)
 or not coalesce(gh_private.has_permission(p_org,'sales.create'),false)
 or not coalesce(gh_private.has_permission(p_org,'management.write'),false) then
  raise exception 'Identity review authority required' using errcode='42501';end if;
 bid:=btrim(p_business_id);official:=btrim(p_official_name);
 if p_attested is distinct from true or bid is null or not coalesce(gh_private.crm_valid_business_id(bid),false)
 or official is null or length(official) not between 1 and 200
 or length(btrim(coalesce(p_source_ref,''))) not between 8 and 500
 or length(btrim(coalesce(p_note,''))) not between 10 and 1000 then
  raise exception 'Verified identity and review required' using errcode='23514';end if;
 -- Source references are private document identifiers, NOT signed URLs or credentials.
 if p_source_ref ~ '[[:cntrl:]]' or p_source_ref ~ '[?#]' or p_source_ref ~ '://' then
  raise exception 'Use a private document reference without URL tokens' using errcode='23514';end if;
 select * into r from public.crm_intake_records where organization_id=p_org and id=p_intake for update;
 if not found then raise exception 'Not accessible' using errcode='42501';end if;
 if r.source_kind='suppression' or r.review_status='ESTO' then raise exception 'Blocked intake cannot form identity' using errcode='23514';end if;
 if r.business_id is not null and r.business_id<>bid then raise exception 'Conflicting source identity requires operator review' using errcode='23514';end if;
 if exists(select 1 from public.crm_intake_records s where s.organization_id=p_org and (s.source_kind='suppression' or s.review_status='ESTO')
   and (s.business_id=bid or (length(r.domain)>0 and s.domain=r.domain) or lower(regexp_replace(s.name,'[^[:alnum:]]','','g'))=lower(regexp_replace(official,'[^[:alnum:]]','','g'))
    or lower(regexp_replace(s.name,'[^[:alnum:]]','','g'))=lower(regexp_replace(r.name,'[^[:alnum:]]','','g')))) then
  raise exception 'Suppression evidence requires separate review' using errcode='23514';end if;
 -- Retry cannot rebind a previously reviewed record or replace its source evidence.
 select * into e from public.crm_intake_identity_events where organization_id=p_org and intake_id=r.id;
 if found then
  if (e.business_id,e.official_name,e.source_ref,e.review_note,e.actor_id,e.company_id) is distinct from
     (bid,official,btrim(p_source_ref),btrim(p_note),auth.uid(),r.linked_company_id) then
   raise exception 'Reviewed identity cannot be rebound' using errcode='23514';end if;
  if exists(select 1 from public.crm_companies where organization_id=p_org and id=e.company_id and status='ESTO') then
   raise exception 'Blocked company' using errcode='23514';end if;
  return e.company_id;
 end if;
 if r.linked_company_id is not null then raise exception 'Existing link requires operator review' using errcode='23514';end if;
 expected:=jsonb_build_object('name',r.name,'business_id',r.business_id,'domain',r.domain,'review_status',r.review_status,'linked_company_id',r.linked_company_id);
 if expected is distinct from p_expected then raise exception 'Intake changed; reload review' using errcode='23514';end if;
 select * into c from public.crm_companies where organization_id=p_org and business_id=bid for update;
 if not found then
  insert into public.crm_companies(organization_id,business_id,name)
  values(p_org,bid,official) on conflict(organization_id,business_id) do nothing;
  select * into c from public.crm_companies where organization_id=p_org and business_id=bid for update;
 end if;
 if c.id is null or c.status='ESTO' or lower(btrim(c.name))<>lower(official) then
  raise exception 'Conflicting or blocked company requires operator review' using errcode='23514';end if;
 -- Never copy source eligibility, assignment, marketing permission or unverified domain.
 update public.crm_intake_records set linked_company_id=c.id where organization_id=p_org and id=r.id;
 insert into public.crm_intake_identity_events(organization_id,intake_id,company_id,business_id,official_name,source_ref,review_note)
 values(p_org,r.id,c.id,bid,official,btrim(p_source_ref),btrim(p_note)) returning * into e;
 insert into public.company_events(organization_id,company_id,actor_id,resource,record_id,operation,new_state)
 values(p_org,c.id,auth.uid(),'intake_identity',e.id,'INSERT',jsonb_build_object('intake_id',r.id,'identity_event_id',e.id));
 return c.id;
end $$;
revoke all on function public.gh_crm_intake_identity(uuid,uuid,text,text,text,text,jsonb,boolean) from public,anon,authenticated,service_role;
grant execute on function public.gh_crm_intake_identity(uuid,uuid,text,text,text,text,jsonb,boolean) to authenticated;
commit;
