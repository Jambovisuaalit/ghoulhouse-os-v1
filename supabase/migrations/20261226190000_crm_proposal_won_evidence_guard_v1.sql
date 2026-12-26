-- Additive candidate only. No production execution or seeded business evidence.
begin;

-- A source is registered ONLY by a separately authorized operator after actual
-- inspection of the referenced immutable document/provider event. No app/API INSERT.
create table public.commercial_evidence_sources (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 company_id uuid not null,
 opportunity_id uuid not null,
 offer_id uuid not null,
 offer_version integer not null check(offer_version>0),
 contact_id uuid not null,
 purpose text not null check(purpose in ('delivery','customer_acceptance','contract_effective','prepayment_check')),
 evidence_type text not null check(evidence_type in ('delivery_receipt','electronic_signature','signed_document','written_acceptance','other_authorized','effective_contract','payment_condition_check')),
 approver_name text not null check(length(btrim(approver_name)) between 1 and 200),
 approver_position text not null check(length(btrim(approver_position)) between 1 and 200),
 occurred_at timestamptz not null,
 source_ref text not null check(length(btrim(source_ref)) between 1 and 1000),
 content_sha256 text not null check(content_sha256 ~ '^[a-f0-9]{64}$'),
 inspected_by uuid not null,
 inspected_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null,
 service_scope text not null check(length(btrim(service_scope)) between 1 and 2000),
 contract_months integer not null check(contract_months between 1 and 120),
 commercial_variations boolean not null default false,
 exception_approval_ref text,
 service_start_at timestamptz,
 condition_result text check(condition_result in ('satisfied','not_required','not_satisfied')),
 contract_draft_id uuid,
 supersedes_id uuid,
 unique(organization_id,id),
 unique(organization_id,purpose,source_ref,content_sha256,offer_id),
 foreign key(organization_id,company_id,opportunity_id) references public.sales_opportunities(organization_id,company_id,id),
 foreign key(organization_id,offer_id) references public.commercial_offers(organization_id,id),
 foreign key(organization_id,contact_id) references public.crm_contacts(organization_id,id),
 foreign key(organization_id,inspected_by) references public.memberships(organization_id,profile_id),
 foreign key(organization_id,contract_draft_id) references public.commercial_contract_drafts(organization_id,id),
 foreign key(organization_id,supersedes_id) references public.commercial_evidence_sources(organization_id,id),
 check(expires_at>inspected_at and occurred_at<=inspected_at),
 check((purpose='delivery' and evidence_type='delivery_receipt')
  or(purpose='customer_acceptance' and evidence_type in ('electronic_signature','signed_document','written_acceptance','other_authorized'))
  or(purpose='contract_effective' and evidence_type='effective_contract')
  or(purpose='prepayment_check' and evidence_type='payment_condition_check')),
 check((evidence_type<>'other_authorized' and not commercial_variations) or coalesce(length(btrim(exception_approval_ref))>0,false)),
 check(purpose not in ('contract_effective','prepayment_check') or contract_draft_id is not null),
 check(purpose<>'contract_effective' or service_start_at is not null),
 check(purpose<>'prepayment_check' or condition_result is not null)
);
create index commercial_evidence_offer_idx on public.commercial_evidence_sources(organization_id,opportunity_id,offer_id,purpose);
create table public.commercial_evidence_events (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 source_id uuid not null,
 event text not null check(event in ('verified','revoked')),
 actor_id uuid not null default auth.uid(),
 reason text not null check(length(btrim(reason)) between 1 and 1000),
 recorded_at timestamptz not null default clock_timestamp(),
 unique(organization_id,source_id,event),
 foreign key(organization_id,source_id) references public.commercial_evidence_sources(organization_id,id),
 foreign key(organization_id,actor_id) references public.memberships(organization_id,profile_id)
);
create table public.commercial_handoffs (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 opportunity_id uuid not null,
 offer_id uuid not null,
 contract_draft_id uuid not null,
 acceptance_source_id uuid not null,
 effective_source_id uuid not null,
 prepayment_source_id uuid not null,
 production_owner_id uuid not null,
 service_start_at timestamptz not null,
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default clock_timestamp(),
 state text not null default 'prepared_not_started' check(state='prepared_not_started'),
 unique(organization_id,opportunity_id),
 foreign key(organization_id,opportunity_id) references public.sales_opportunities(organization_id,id),
 foreign key(organization_id,offer_id) references public.commercial_offers(organization_id,id),
 foreign key(organization_id,contract_draft_id) references public.commercial_contract_drafts(organization_id,id),
 foreign key(organization_id,acceptance_source_id) references public.commercial_evidence_sources(organization_id,id),
 foreign key(organization_id,effective_source_id) references public.commercial_evidence_sources(organization_id,id),
 foreign key(organization_id,prepayment_source_id) references public.commercial_evidence_sources(organization_id,id),
 foreign key(organization_id,production_owner_id) references public.memberships(organization_id,profile_id),
 foreign key(organization_id,created_by) references public.memberships(organization_id,profile_id)
);

do $$ declare t text;begin
 foreach t in array array['commercial_evidence_sources','commercial_evidence_events','commercial_handoffs'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy evidence_read on public.%I for select to authenticated using(gh_private.has_permission(organization_id,''sales.read''))',t);
 end loop;
end $$;
create function gh_private.evidence_immutable() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'Append a new source/event, never overwrite evidence history' using errcode='42501';end $$;
revoke all on function gh_private.evidence_immutable() from public,anon,authenticated,service_role;
do $$ declare t text;begin
 foreach t in array array['commercial_evidence_sources','commercial_evidence_events','commercial_handoffs'] loop
  execute format('create trigger evidence_immutable before update or delete on public.%I for each row execute function gh_private.evidence_immutable()',t);
 end loop;
end $$;

create function gh_private.evidence_source_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare offer public.commercial_offers%rowtype;
begin
 select * into offer from public.commercial_offers where organization_id=new.organization_id and id=new.offer_id;
 if not found or (offer.company_id,offer.opportunity_id,offer.version) is distinct from (new.company_id,new.opportunity_id,new.offer_version) then
  raise exception 'Source must bind exact company, opportunity and offer version' using errcode='23514';end if;
 perform 1 from public.sales_opportunities where organization_id=new.organization_id and id=new.opportunity_id for update;
 if new.inspected_at>clock_timestamp() or new.occurred_at>clock_timestamp() or new.occurred_at<offer.created_at
  or not exists(select 1 from public.crm_contacts where organization_id=new.organization_id and id=new.contact_id and company_id=new.company_id)
  or not exists(select 1 from public.memberships m join public.membership_roles mr on(mr.organization_id,mr.profile_id)=(m.organization_id,m.profile_id)
   join public.role_permissions rp on rp.role_code=mr.role_code
   where m.organization_id=new.organization_id and m.profile_id=new.inspected_by and m.status='active' and rp.permission_code='management.write') then
  raise exception 'Verified contact and authorized source inspector required' using errcode='23514';end if;
 if new.contract_draft_id is not null and not exists(select 1 from public.commercial_contract_drafts where organization_id=new.organization_id and id=new.contract_draft_id and offer_id=new.offer_id) then
  raise exception 'Contract must reference exact offer' using errcode='23514';end if;
 if new.supersedes_id is not null and not exists(select 1 from public.commercial_evidence_sources where organization_id=new.organization_id and id=new.supersedes_id and opportunity_id=new.opportunity_id and purpose=new.purpose) then
  raise exception 'Invalid superseded source' using errcode='23514';end if;
 return new;
end $$;
revoke all on function gh_private.evidence_source_guard() from public,anon,authenticated,service_role;
create trigger evidence_source_guard before insert on public.commercial_evidence_sources for each row execute function gh_private.evidence_source_guard();

create function gh_private.evidence_live(p_org uuid,p_source uuid,p_purpose text,p_offer uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.commercial_evidence_sources s
 where s.organization_id=p_org and s.id=p_source and s.purpose=p_purpose and s.offer_id=p_offer
  and s.expires_at>statement_timestamp()
  and exists(select 1 from public.commercial_evidence_events e where e.organization_id=p_org and e.source_id=s.id and e.event='verified')
  and exists(select 1 from public.commercial_evidence_events e
    join public.memberships m on(m.organization_id,m.profile_id)=(e.organization_id,e.actor_id)
    join public.membership_roles mr on(mr.organization_id,mr.profile_id)=(m.organization_id,m.profile_id)
    join public.role_permissions rp on rp.role_code=mr.role_code
    where e.organization_id=p_org and e.source_id=s.id and e.event='verified' and m.status='active' and rp.permission_code='management.write')
  and not exists(select 1 from public.commercial_evidence_events e where e.organization_id=p_org and e.source_id=s.id and e.event='revoked')
  and not exists(select 1 from public.commercial_evidence_sources successor where successor.organization_id=p_org and successor.supersedes_id=s.id)
 )
$$;
revoke all on function gh_private.evidence_live(uuid,uuid,text,uuid) from public,anon,authenticated,service_role;

create function public.gh_commercial_evidence_event(p_org uuid,p_source uuid,p_event text,p_reason text) returns uuid
language plpgsql security definer set search_path='' as $$
declare s public.commercial_evidence_sources%rowtype; offer public.commercial_offers%rowtype; eid uuid;
begin
 perform gh_private.commercial_require(p_org,'management.write');
 if p_event not in ('verified','revoked') or p_event is null then raise exception 'Invalid event' using errcode='23514';end if;
 select * into s from public.commercial_evidence_sources where organization_id=p_org and id=p_source;
 if not found then raise exception 'Source not accessible' using errcode='42501';end if;
 perform 1 from public.sales_opportunities where organization_id=p_org and id=s.opportunity_id for update;
 select * into offer from public.commercial_offers where organization_id=p_org and id=s.offer_id;
 if p_event='verified' then
  if auth.uid()=s.inspected_by or auth.uid()=offer.created_by then raise exception 'Independent authorized verifier required' using errcode='42501';end if;
  if s.expires_at<=clock_timestamp() or exists(select 1 from public.commercial_evidence_events where organization_id=p_org and source_id=s.id and event='revoked') then
   raise exception 'Expired or revoked source' using errcode='23514';end if;
 end if;
 if length(btrim(coalesce(p_reason,''))) not between 1 and 1000 then raise exception 'Review reason required' using errcode='23514';end if;
 select id into eid from public.commercial_evidence_events where organization_id=p_org and source_id=s.id and event=p_event;
 if found then return eid;end if;
 insert into public.commercial_evidence_events(organization_id,source_id,event,actor_id,reason) values(p_org,s.id,p_event,auth.uid(),p_reason) returning id into eid;
 insert into public.company_events(organization_id,company_id,actor_id,resource,record_id,operation,new_state)
 values(p_org,s.company_id,auth.uid(),'commercial_evidence',eid,'INSERT',jsonb_build_object('source_id',s.id,'event',p_event,'offer_id',s.offer_id,'version',s.offer_version));
 return eid;
end $$;
revoke all on function public.gh_commercial_evidence_event(uuid,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.gh_commercial_evidence_event(uuid,uuid,text,text) to authenticated;

create function gh_private.commercial_gate(p_org uuid,p_opp uuid,p_phase text) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare o public.sales_opportunities%rowtype; offer public.commercial_offers%rowtype;
begin
 if p_phase not in ('proposal','won') or p_phase is null then return false;end if;
 select * into o from public.sales_opportunities where organization_id=p_org and id=p_opp;
 if not found then return false;end if;
 select * into offer from public.commercial_offers where organization_id=p_org and opportunity_id=p_opp order by version desc limit 1;
 if not found or not public.gh_crm_ready(p_org,o.company_id)
  or not exists(select 1 from public.crm_companies c where c.organization_id=p_org and c.id=o.company_id and c.assigned_to=o.assigned_to and c.approval_revision=(offer.snapshot->>'company_revision')::bigint)
  or not exists(select 1 from public.commercial_offer_approvals where organization_id=p_org and offer_id=offer.id)
  or not exists(select 1 from public.commercial_catalog_releases where organization_id=p_org and catalog_id=offer.catalog_id)
  or not exists(select 1 from public.crm_sales_records where organization_id=p_org and opportunity_id=p_opp and kind='discovery')
  or length(btrim(coalesce(offer.snapshot->>'terms','')))=0
  or jsonb_array_length(offer.snapshot->'lines')<1 then return false;end if;
 if not exists(select 1 from public.commercial_evidence_sources s where s.organization_id=p_org and s.opportunity_id=p_opp
   and gh_private.evidence_live(p_org,s.id,'delivery',offer.id) and s.contract_months>=1 and length(btrim(s.service_scope))>0) then return false;end if;
 if p_phase='won' and not exists(select 1 from public.commercial_evidence_sources s where s.organization_id=p_org and s.opportunity_id=p_opp
   and gh_private.evidence_live(p_org,s.id,'customer_acceptance',offer.id)
   and exists(select 1 from public.commercial_evidence_sources d where d.organization_id=p_org and d.opportunity_id=p_opp
    and gh_private.evidence_live(p_org,d.id,'delivery',offer.id) and s.occurred_at>=d.occurred_at
    and s.contract_months=d.contract_months and s.service_scope=d.service_scope)) then return false;end if;
 return true;
end $$;
revoke all on function gh_private.commercial_gate(uuid,uuid,text) from public,anon,authenticated,service_role;
create function public.gh_commercial_gate(p_org uuid,p_opportunity uuid,p_phase text) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(gh_private.has_permission(p_org,'sales.read'),false) and gh_private.commercial_gate(p_org,p_opportunity,p_phase)
$$;
revoke all on function public.gh_commercial_gate(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.gh_commercial_gate(uuid,uuid,text) to authenticated;

create function gh_private.opportunity_evidence_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare code text; outcome text; phase text;
begin
 select lower(s.code),s.outcome into code,outcome from public.sales_pipeline_stages s where s.organization_id=new.organization_id and s.id=new.stage_id;
 if outcome='won' then phase:='won';
 elsif code in ('proposal','proposal_sent','offer_sent') then phase:='proposal';end if;
 if phase is not null then
  -- INSERT cannot already have a bound offer; UPDATE is rechecked even without a stage change.
  if tg_op='INSERT' or not gh_private.commercial_gate(new.organization_id,new.id,phase) then
   raise exception 'Verified delivery/customer acceptance for exact offer required' using errcode='23514';end if;
 end if;
 return new;
end $$;
revoke all on function gh_private.opportunity_evidence_guard() from public,anon,authenticated,service_role;
create trigger opportunity_evidence_guard before insert or update on public.sales_opportunities for each row execute function gh_private.opportunity_evidence_guard();

create function public.gh_commercial_handoff(p_org uuid,p_opportunity uuid,p_acceptance uuid,p_effective uuid,p_prepayment uuid,p_contract uuid,p_start timestamptz,p_owner uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare offer public.commercial_offers%rowtype; hid uuid; old public.commercial_handoffs%rowtype;
begin
 perform gh_private.commercial_require(p_org,'management.write');
 perform 1 from public.sales_opportunities o join public.sales_pipeline_stages s on(s.organization_id,s.id)=(o.organization_id,o.stage_id)
  where o.organization_id=p_org and o.id=p_opportunity and s.outcome='won' and s.active for update of o;
 if not found or not gh_private.commercial_gate(p_org,p_opportunity,'won') then raise exception 'Current evidenced WON required' using errcode='23514';end if;
 select * into offer from public.commercial_offers where organization_id=p_org and opportunity_id=p_opportunity order by version desc limit 1;
 if not gh_private.evidence_live(p_org,p_acceptance,'customer_acceptance',offer.id)
  or not gh_private.evidence_live(p_org,p_effective,'contract_effective',offer.id)
  or not gh_private.evidence_live(p_org,p_prepayment,'prepayment_check',offer.id)
  or p_start is null
  or not exists(select 1 from public.commercial_contract_drafts where organization_id=p_org and id=p_contract and offer_id=offer.id)
  or not exists(select 1 from public.commercial_evidence_sources where organization_id=p_org and id=p_effective and contract_draft_id=p_contract and service_start_at=p_start)
  or not exists(select 1 from public.commercial_evidence_sources where organization_id=p_org and id=p_prepayment and contract_draft_id=p_contract and condition_result in ('satisfied','not_required'))
  or not exists(select 1 from public.memberships m join public.membership_roles mr on(mr.organization_id,mr.profile_id)=(m.organization_id,m.profile_id)
    join public.role_permissions rp on rp.role_code=mr.role_code where m.organization_id=p_org and m.profile_id=p_owner and m.status='active' and rp.permission_code='production.read') then
   raise exception 'Effective contract, payment condition check, start and production owner required' using errcode='23514';end if;
 select * into old from public.commercial_handoffs where organization_id=p_org and opportunity_id=p_opportunity;
 if found then
  if (old.offer_id,old.contract_draft_id,old.acceptance_source_id,old.effective_source_id,old.prepayment_source_id,old.production_owner_id,old.service_start_at)
   is distinct from (offer.id,p_contract,p_acceptance,p_effective,p_prepayment,p_owner,p_start) then raise exception 'Handoff already bound to different evidence' using errcode='23514';end if;
  return old.id;
 end if;
 insert into public.commercial_handoffs(organization_id,opportunity_id,offer_id,contract_draft_id,acceptance_source_id,effective_source_id,prepayment_source_id,production_owner_id,service_start_at)
 values(p_org,p_opportunity,offer.id,p_contract,p_acceptance,p_effective,p_prepayment,p_owner,p_start) returning id into hid;
 insert into public.company_events(organization_id,company_id,actor_id,resource,record_id,operation,new_state)
 values(p_org,offer.company_id,auth.uid(),'commercial_handoff',hid,'INSERT',jsonb_build_object('offer_id',offer.id,'state','prepared_not_started'));
 return hid;
end $$;
revoke all on function public.gh_commercial_handoff(uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.gh_commercial_handoff(uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,uuid) to authenticated;

-- The previous pending request is not the validated handoff event. Preserve old
-- history but stop creating misleading new requests through the legacy endpoint.
create function gh_private.legacy_handoff_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if new.kind='handoff_request' then raise exception 'Use evidence-bound commercial handoff' using errcode='23514';end if;
 return new;
end $$;
revoke all on function gh_private.legacy_handoff_guard() from public,anon,authenticated,service_role;
create trigger legacy_handoff_guard before insert on public.crm_sales_records for each row execute function gh_private.legacy_handoff_guard();

-- A witnessed customer acceptance can precede draft formation. Reuse the exact
-- existing contract RPC, preserving latest-version/internal-approval/eligibility
-- checks and idempotency; allow WON only while evidence gate remains current.
create or replace function public.gh_commercial_contract(p_org uuid,p_offer uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare offer public.commercial_offers%rowtype;cid uuid;
begin
 perform gh_private.commercial_require(p_org,'management.write');
 select * into offer from public.commercial_offers where organization_id=p_org and id=p_offer;
 if not found then raise exception 'Not accessible' using errcode='42501';end if;
 perform 1 from public.sales_opportunities where organization_id=p_org and id=offer.opportunity_id for update;
 perform 1 from public.crm_companies where organization_id=p_org and id=offer.company_id for update;
 if not exists(select 1 from public.commercial_offer_approvals where organization_id=p_org and offer_id=p_offer) or not public.gh_crm_ready(p_org,offer.company_id) or not exists(select 1 from public.crm_companies c join public.sales_opportunities o on(o.organization_id,o.company_id)=(c.organization_id,c.id) join public.sales_pipeline_stages st on(st.organization_id,st.id)=(o.organization_id,o.stage_id) where c.organization_id=p_org and c.id=offer.company_id and o.id=offer.opportunity_id and o.assigned_to=offer.created_by and c.assigned_to=offer.created_by and c.approval_revision=(offer.snapshot->>'company_revision')::bigint and length(btrim(o.next_action))>0 and st.active and (st.outcome='open' or (st.outcome='won' and gh_private.commercial_gate(p_org,offer.opportunity_id,'won')))) or exists(select 1 from public.commercial_offers where organization_id=p_org and opportunity_id=offer.opportunity_id and version>offer.version) then raise exception 'Current approved eligible offer required' using errcode='23514';end if;
 select id into cid from public.commercial_contract_drafts where organization_id=p_org and offer_id=p_offer;
 if found then return cid;end if;
 insert into public.commercial_contract_drafts(organization_id,offer_id,company_id,snapshot) values(p_org,p_offer,offer.company_id,offer.snapshot) returning id into cid;
 return cid;
end $$;

commit;
