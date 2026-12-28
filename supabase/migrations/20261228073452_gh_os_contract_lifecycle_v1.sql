-- A contract draft remains immutable. Status events are separately append-only.
-- No customer signature is inferred from internal offer approval or these states.
begin;
create table public.commercial_contract_events (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null,
 contract_id uuid not null, status text not null check(status in ('sent','accepted','active','ended')),
 evidence_reference text not null check(length(btrim(evidence_reference)) between 9 and 1000 and evidence_reference ~ '^https://[^[:space:]]+$'),
 evidence_note text not null check(length(btrim(evidence_note)) between 1 and 1000),
 verified_by uuid not null, changed_at timestamptz not null default clock_timestamp(),
 foreign key(organization_id,contract_id) references public.commercial_contract_drafts(organization_id,id),
 foreign key(organization_id,verified_by) references public.memberships(organization_id,profile_id),
 unique(organization_id,contract_id,status)
);
create index commercial_contract_events_timeline_idx on public.commercial_contract_events(organization_id,contract_id,changed_at desc,id desc);
alter table public.commercial_contract_events enable row level security;
revoke all on public.commercial_contract_events from public,anon,authenticated,service_role;
grant select on public.commercial_contract_events to authenticated;
create policy commercial_contract_events_read on public.commercial_contract_events for select to authenticated using(gh_private.has_permission(organization_id,'sales.read'));

create function gh_private.record_contract_status(p_org uuid,p_contract uuid,p_status text,p_evidence_reference text,p_evidence_note text,p_verified boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare previous text; event_id uuid; current_contract uuid;
begin
 if auth.uid() is null or not gh_private.has_permission(p_org,'management.write') or not gh_private.has_permission(p_org,'sales.read') then
  raise exception 'Contract evidence review requires management permission' using errcode='42501';end if;
 -- A durable explicit evidence reference and human review are required for every transition.
 if p_verified is distinct from true or p_evidence_reference is null or length(btrim(p_evidence_reference)) not between 9 and 1000 or p_evidence_reference !~ '^https://[^[:space:]]+$' or p_evidence_note is null or length(btrim(p_evidence_note)) not between 1 and 1000 then
  raise exception 'Verified evidence reference and description required' using errcode='23514';end if;
 select id into current_contract from public.commercial_contract_drafts where organization_id=p_org and id=p_contract for update;
 if not found then raise exception 'Contract not accessible' using errcode='42501';end if;
 select status into previous from public.commercial_contract_events where organization_id=p_org and contract_id=p_contract order by changed_at desc,id desc limit 1;
 previous:=coalesce(previous,'draft');
 if not ((previous='draft' and p_status='sent') or (previous='sent' and p_status='accepted') or (previous='accepted' and p_status='active') or (previous='active' and p_status='ended')) then
  raise exception 'Contract transition not allowed' using errcode='23514';end if;
 insert into public.commercial_contract_events(organization_id,contract_id,status,evidence_reference,evidence_note,verified_by)
 values(p_org,p_contract,p_status,btrim(p_evidence_reference),btrim(p_evidence_note),auth.uid()) returning id into event_id;
 return event_id;
end $$;
revoke all on function gh_private.record_contract_status(uuid,uuid,text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function gh_private.record_contract_status(uuid,uuid,text,text,text,boolean) to authenticated;
create function public.gh_commercial_contract_status(p_org uuid,p_contract uuid,p_status text,p_evidence_reference text,p_evidence_note text,p_verified boolean) returns uuid
language sql security invoker set search_path='' as $$ select gh_private.record_contract_status(p_org,p_contract,p_status,p_evidence_reference,p_evidence_note,p_verified) $$;
revoke all on function public.gh_commercial_contract_status(uuid,uuid,text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.gh_commercial_contract_status(uuid,uuid,text,text,text,boolean) to authenticated;

create view public.commercial_contract_status with(security_invoker=true) as
 select d.id,d.organization_id,d.offer_id,d.company_id,d.created_at,coalesce(e.status,'draft') as status,coalesce(e.changed_at,d.created_at) as changed_at
 from public.commercial_contract_drafts d left join lateral(select status,changed_at from public.commercial_contract_events e where(e.organization_id,e.contract_id)=(d.organization_id,d.id) order by changed_at desc,id desc limit 1) e on true;
revoke all on public.commercial_contract_status from public,anon,authenticated,service_role;
grant select on public.commercial_contract_status to authenticated;
commit;
