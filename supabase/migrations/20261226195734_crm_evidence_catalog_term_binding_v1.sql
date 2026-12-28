-- Candidate additive guard. Retains prior migration bytes, catalog pricing, and evidence history.
begin;
create function gh_private.growth_pilot_evidence_term_matches(p_snapshot jsonb,p_months integer) returns boolean
language plpgsql immutable set search_path='' as $$
declare line jsonb; qty integer;
begin
 if p_snapshot->>'catalog_code' is distinct from 'GROWTH_PILOT' then return true;end if;
 if jsonb_typeof(p_snapshot->'lines') is distinct from 'array' then return false;end if;
 if jsonb_array_length(p_snapshot->'lines')<>1 then return false;end if;
 line:=p_snapshot->'lines'->0;
 if coalesce(line->>'quantity','') !~ '^[0-9]{1,4}$' then return false;end if;
 qty:=(line->>'quantity')::integer;
 if line->>'code'='GROWTH_PILOT_3KK' and lower(btrim(line->>'unit'))='3 kk pilotti' then
  return coalesce(qty>=1 and p_months=qty*3,false);
 elsif line->>'code'='GROWTH_PILOT_MONTHLY' and lower(btrim(line->>'unit')) in ('kk','month') then
  return coalesce(qty>=3 and p_months=qty,false);
 end if;
 return false;
end $$;
revoke all on function gh_private.growth_pilot_evidence_term_matches(jsonb,integer) from public,anon,authenticated,service_role;
create function gh_private.evidence_catalog_term_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.commercial_offers o where o.organization_id=new.organization_id and o.id=new.offer_id
   and gh_private.growth_pilot_evidence_term_matches(o.snapshot,new.contract_months)) then
  raise exception 'Evidence period must match the immutable Growth Pilot offer term' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function gh_private.evidence_catalog_term_guard() from public,anon,authenticated,service_role;
create trigger evidence_catalog_term_guard before insert on public.commercial_evidence_sources
 for each row execute function gh_private.evidence_catalog_term_guard();
-- Check historical sources again at every live gate, including handoff.
create or replace function gh_private.evidence_live(p_org uuid,p_source uuid,p_purpose text,p_offer uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.commercial_evidence_sources s
 where s.organization_id=p_org and s.id=p_source and s.purpose=p_purpose and s.offer_id=p_offer
  and exists(select 1 from public.commercial_offers o where o.organization_id=s.organization_id and o.id=s.offer_id
    and gh_private.growth_pilot_evidence_term_matches(o.snapshot,s.contract_months))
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

-- Existing configured production aliases must also be gated, even before a label/code migration.
create or replace function gh_private.opportunity_evidence_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare code text; outcome text; phase text;
begin
 select lower(s.code),s.outcome into code,outcome from public.sales_pipeline_stages s where s.organization_id=new.organization_id and s.id=new.stage_id;
 if outcome='won' then phase:='won';
 elsif code in ('proposal','proposal_sent','offer_sent','offer','decision') then phase:='proposal';end if;
 if phase is not null then
  -- INSERT cannot already have a bound offer; UPDATE is rechecked even without a stage change.
  if tg_op='INSERT' or not gh_private.commercial_gate(new.organization_id,new.id,phase) then
   raise exception 'Verified delivery/customer acceptance for exact offer required' using errcode='23514';end if;
 end if;
 return new;
end $$;
revoke all on function gh_private.opportunity_evidence_guard() from public,anon,authenticated,service_role;

commit;
