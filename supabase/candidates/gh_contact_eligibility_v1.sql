-- Targeted additive candidate. Apply only after testing against the current
-- production schema; do not replay the divergent historical migration chain.
begin;

-- Source history is immutable. A narrowly typed, operator-only resolution
-- can identify a derived "awaiting release gate" snapshot, not an actual
-- customer opt-out. The original source and its raw EI remain untouched.
create table gh_private.crm_contact_source_reconciliations (
 organization_id uuid not null,
 company_id uuid not null,
 source_id uuid primary key references public.crm_intake_records(id),
 source_digest text not null check(source_digest ~ '^[0-9a-f]{32}$'),
 evidence text not null check(length(btrim(evidence)) between 1 and 2000),
 resolved_at timestamptz not null default clock_timestamp(),
 foreign key(organization_id,company_id) references public.crm_companies(organization_id,id)
);
alter table gh_private.crm_contact_source_reconciliations enable row level security;
revoke all on gh_private.crm_contact_source_reconciliations from public,anon,authenticated,service_role;

-- Source denials are hard stops, including unresolved source rows matched by
-- verified identity. A resolution can only classify this exact generated
-- pending-release snapshot. It cannot remove a suppression, override an
-- explicit contact_permission denial or turn a source marker into approval.
create function gh_private.crm_source_blocks_contact(p_org uuid,p_company uuid)
returns boolean language sql stable security definer set search_path='' as $$
 -- raw_record is intentionally not granted to client roles. This narrow
 -- private predicate discloses only a denial bit and fails closed unless
 -- the caller is a current manager or the company's assigned seller.
 select case when (
   auth.uid() is null and session_user=pg_get_userbyid((select relowner from pg_catalog.pg_class where oid='public.crm_companies'::regclass))
    and current_setting('role',true) in ('none',session_user)
  ) or (auth.uid() is not null and gh_private.has_permission(p_org,'management.read'))
   or (auth.uid() is not null and gh_private.has_permission(p_org,'sales.read')
     and exists(select 1 from public.crm_companies c where c.organization_id=p_org and c.id=p_company and c.assigned_to=auth.uid()))
 then exists(
  select 1 from public.crm_companies c join public.crm_intake_records s
    on s.organization_id=c.organization_id
   and (s.linked_company_id=c.id or s.business_id=c.business_id
     or (length(s.domain)>0 and s.domain=c.website_domain)
     or lower(regexp_replace(s.name,'[^[:alnum:]]','','g'))=lower(regexp_replace(c.name,'[^[:alnum:]]','','g')))
  where c.organization_id=p_org and c.id=p_company
   and (s.source_kind='suppression' or
    upper(btrim(coalesce(s.raw_record->>'contact_permission',''))) in ('EI','NO','FALSE','ESTO','BLOCKED','DENIED') or
    (upper(btrim(coalesce(s.raw_record->>'contact_allowed',''))) in ('EI','NO','FALSE','ESTO','BLOCKED','DENIED')
     and not coalesce((
       s.source_kind='prospect' and s.source_name='GH_CRM_MASTER_CONSOLIDATED_2026-12-28'
       and s.review_status='EPÄSELVÄ' and s.linked_company_id=c.id and s.business_id=c.business_id
       and s.raw_record->>'reason'='GH OS OK – kontaktointi edellyttää erikseen ajantasaisen vapautusportin.'
       and s.raw_record->>'state'='OK' and s.raw_record->>'suppression'='false' and s.raw_record->>'conflict'='false'
       and upper(btrim(coalesce(s.raw_record->>'contact_allowed','')))='EI'
       and coalesce(s.raw_record->>'contact_permission','')=''
       and exists(select 1 from gh_private.crm_contact_source_reconciliations r
        where r.organization_id=c.organization_id and r.company_id=c.id and r.source_id=s.id
          and r.source_digest=md5(s.raw_record::text))
     ),false)))
 ) else true end
$$;
revoke all on function gh_private.crm_source_blocks_contact(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function gh_private.crm_source_blocks_contact(uuid,uuid) to authenticated;

-- Pre-review: actual firmographic evidence, a recorded contact route and
-- all three explicit clear history checks. No history, no suppression.
-- Project size and decision maker can be unknown; a known rejection is
-- not the same thing as unknown. Do not edit the stored ICP score.
create function gh_private.crm_contact_base(p_org uuid,p_company uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select exists(
  select 1 from public.crm_companies c join public.prospects p
   on (p.organization_id,p.company_id)=(c.organization_id,c.id)
  where c.organization_id=p_org and c.id=p_company and c.status='OK'
   and c.industry='remodeling' and c.uusimaa and c.employees between 2 and 10
   and c.customer_check='clear' and c.contact_check='clear' and c.marketing_check='clear'
   and exists(select 1 from public.organizations o where o.id=c.organization_id and o.active)
   and exists(select 1 from public.crm_contacts k where (k.organization_id,k.company_id)=(c.organization_id,c.id)
     and (btrim(k.email) ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
       or length(regexp_replace(k.phone,'[^0-9]','','g')) between 7 and 15))
   and not exists(select 1 from public.crm_contact_history h where (h.organization_id,h.company_id)=(c.organization_id,c.id))
   and not exists(select 1 from public.suppression_list s where (s.organization_id,s.company_id)=(c.organization_id,c.id))
   and not gh_private.crm_source_blocks_contact(c.organization_id,c.id)
   and (select count(*) from (select distinct on(v.criterion) v.criterion,v.result
     from public.prospect_verifications v where (v.organization_id,v.prospect_id)=(p.organization_id,p.id)
     order by v.criterion,v.created_at desc,v.id desc) latest
     where latest.criterion in ('industry','region','employee_count') and latest.result='confirmed')=3
   and not exists(select 1 from (select distinct on(v.criterion) v.criterion,v.result
     from public.prospect_verifications v where (v.organization_id,v.prospect_id)=(p.organization_id,p.id)
     order by v.criterion,v.created_at desc,v.id desc) latest
     where latest.result='rejected')
 )
$$;
revoke all on function gh_private.crm_contact_base(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function gh_private.crm_contact_base(uuid,uuid) to authenticated;

create function public.gh_contact_reviewable(p_org uuid,p_company uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce(gh_private.has_permission(p_org,'management.write')
   and gh_private.has_permission(p_org,'sales.read')
   and gh_private.crm_contact_base(p_org,p_company),false)
$$;
revoke all on function public.gh_contact_reviewable(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.gh_contact_reviewable(uuid,uuid) to authenticated;

-- Retain the existing approval revision and latest evidence rules. More
-- evidence after review requires fresh approval; unknown optional criteria
-- are never manufactured as confirmed.
create function gh_private.crm_contact_preassignment(p_org uuid,p_company uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select gh_private.crm_contact_base(p_org,p_company) and exists(
  select 1 from public.crm_companies c join public.prospects p
   on (p.organization_id,p.company_id)=(c.organization_id,c.id)
  join lateral(select r.* from public.prospect_reviews r where
   (r.organization_id,r.prospect_id)=(p.organization_id,p.id)
   order by r.created_at desc,r.id desc limit 1) review on true
  where c.organization_id=p_org and c.id=p_company
   and review.decision='OK' and review.company_revision=c.approval_revision
   and not exists(select 1 from (select distinct on(v.criterion) v.created_at,v.criterion
     from public.prospect_verifications v where (v.organization_id,v.prospect_id)=(p.organization_id,p.id)
     order by v.criterion,v.created_at desc,v.id desc) latest
    where latest.created_at>review.created_at)
 )
$$;
revoke all on function gh_private.crm_contact_preassignment(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function gh_private.crm_contact_preassignment(uuid,uuid) to authenticated;

create function public.gh_contact_ready(p_org uuid,p_company uuid)
returns boolean language sql volatile security invoker set search_path='' as $$
 select gh_private.crm_contact_preassignment(p_org,p_company) and exists(
  select 1 from public.crm_companies c join public.memberships m
   on (m.organization_id,m.profile_id)=(c.organization_id,c.assigned_to)
  join public.membership_roles mr on (mr.organization_id,mr.profile_id)=(m.organization_id,m.profile_id)
  where c.organization_id=p_org and c.id=p_company and m.status='active' and mr.role_code='sales'
 )
$$;
revoke all on function public.gh_contact_ready(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.gh_contact_ready(uuid,uuid) to authenticated;

-- Review trigger: retain qualified review path for the commercial engine;
-- a new contact-only review must satisfy the stricter cold-contact base.
-- An explicit source denial always blocks approval.
create or replace function gh_private.revenue_guard_review() returns trigger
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
 if not found or c.status<>'OK' or c.customer_check<>'clear' or c.contact_check<>'clear' or c.marketing_check<>'clear'
  or gh_private.crm_source_blocks_contact(c.organization_id,c.id)
  or exists(select 1 from public.suppression_list s where (s.organization_id,s.company_id)=(c.organization_id,c.id))
 then raise exception 'Company is not eligible for review approval' using errcode='23514'; end if;
 if gh_private.crm_contact_base(c.organization_id,c.id) then return new; end if;
 select count(*) into confirmed from (
  select distinct on (criterion) criterion,result from public.prospect_verifications
   where organization_id=new.organization_id and prospect_id=new.prospect_id
   order by criterion,created_at desc,id desc
 ) latest where result='confirmed';
 if confirmed<>5 or c.icp_score<>100 then raise exception 'Contact evidence or five current qualification confirmations required' using errcode='23514'; end if;
 return new;
end $$;

-- Existing allocation trigger still checks authorized manager, revision and
-- active sales membership. Only the preassignment predicate changes.
create or replace function gh_private.crm_preassignment_ready(p_org uuid,p_company uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select gh_private.crm_contact_preassignment(p_org,p_company)
$$;

-- Preserve view columns exactly (including any additive columns on the live
-- schema). The existing views are SECURITY INVOKER, and their grants remain.
do $$
declare v regclass; olddef text; newdef text;
begin
 foreach v in array array['public.crm_contactable_companies'::regclass,'public.crm_noncontactable_companies'::regclass] loop
  olddef:=pg_get_viewdef(v,true);
  newdef:=regexp_replace(olddef,'\mgh_crm_ready\M','gh_contact_ready','g');
  if newdef=olddef then raise exception 'Unexpected CRM view definition: %',v; end if;
  execute format('create or replace view %s with (security_invoker=true) as %s',v,newdef);
 end loop;
end $$;

create or replace function gh_private.company_contact_guard() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.kind in ('contact','followup') then
  perform 1 from public.crm_companies where organization_id=new.organization_id and id=new.company_id for update;
  if not exists(select 1 from public.crm_companies c where c.organization_id=new.organization_id
     and c.id=new.company_id and c.assigned_to=auth.uid()) then
   raise exception 'Company is not in this seller queue' using errcode='42501';
  end if;
  if gh_private.crm_source_blocks_contact(new.organization_id,new.company_id)
   or (new.kind='contact' and not public.gh_contact_ready(new.organization_id,new.company_id))
   or (new.kind='followup' and not public.gh_crm_ready(new.organization_id,new.company_id))
  then raise exception 'Current prospect approval required' using errcode='23514'; end if;
 end if;
 return new;
end $$;

-- BEFORE trigger has already enforced contact or followup eligibility
-- under the company lock. Do not test readiness AFTER history insertion.
create or replace function gh_private.crm_history_effect() returns trigger
language plpgsql security invoker set search_path='' as $$
declare current_company public.crm_companies%rowtype;
begin
 select * into current_company from public.crm_companies
 where organization_id=new.organization_id and id=new.company_id for update;
 if not found then raise exception 'Company not accessible' using errcode='42501'; end if;
 if new.kind in ('contact','followup') and
  (current_company.status<>'OK' or current_company.assigned_to is distinct from auth.uid())
 then raise exception 'Company is not in this seller queue' using errcode='42501'; end if;
 if new.kind='opt_out' then
  update public.crm_companies set status='ESTO',status_evidence=new.note
   where organization_id=new.organization_id and id=new.company_id;
 elsif current_company.status<>'ESTO' then
  update public.crm_companies set status='HOLD',status_evidence=new.note
   where organization_id=new.organization_id and id=new.company_id;
 end if;
 return new;
end $$;

-- Production has an additional call RPC not present in the baseline chain.
-- Change exactly its one readiness call, preserving all other existing
-- authorization, locks, source hard stops, audit and idempotency checks.
do $$
declare f regprocedure; def text; old_call text:='public.gh_crm_ready(p_org,p_company)';
 old_source_guard text:=$guard$IF EXISTS (
      SELECT 1 FROM public.crm_intake_records s
       WHERE s.organization_id=p_org AND s.source_kind='prospect'
         AND (s.linked_company_id=p_company OR s.business_id=v_company.business_id
           OR (length(s.domain)>0 AND s.domain=v_company.website_domain)
           OR lower(regexp_replace(s.name,'[^[:alnum:]]','','g'))=lower(regexp_replace(v_company.name,'[^[:alnum:]]','','g')))
         AND (upper(btrim(COALESCE(s.raw_record->>'contact_permission','')))='EI'
           OR upper(btrim(COALESCE(s.raw_record->>'contact_allowed','')))='EI')
    ) THEN$guard$;
begin
 f:=to_regprocedure('public.record_call_outcome(uuid,uuid,uuid,jsonb)');
 if f is not null then
  def:=pg_get_functiondef(f);
  if (length(def)-length(replace(def,old_call,'')))/length(old_call)<>1 then
   raise exception 'Unexpected record_call_outcome definition; manual reconciliation required';
  end if;
  if (length(def)-length(replace(def,old_source_guard,'')))/length(old_source_guard)<>1 then
   raise exception 'Unexpected call RPC source guard; manual reconciliation required';
  end if;
  execute replace(replace(def,old_call,'public.gh_contact_ready(p_org,p_company)'),old_source_guard,
   'IF gh_private.crm_source_blocks_contact(p_org,p_company) THEN');
 end if;
end $$;
commit;
