-- GH_OS_SALES_AGENT_IDENTITY_IMPLEMENTATION_V1 — DRAFT candidate, not an applied migration.
-- Never run against production; no identity or mandate is provisioned by this file.
-- Fingerprints are derived from the repository guard source, including its contact-eligibility candidate.
-- Fail closed on drift rather than replacing an unreviewed existing guard.
begin;
do $$
begin
 if (select md5(prosrc) from pg_proc where oid=to_regprocedure('gh_private.crm_guard_company()')) is distinct from '7a67cba5491d33b2977edfe5de6afa83'
 or (select md5(prosrc) from pg_proc where oid=to_regprocedure('gh_private.crm_preassignment_ready(uuid,uuid)')) is distinct from '22a3a248ad4b1166b2249d6a9f343232'
 or (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.gh_crm_ready(uuid,uuid)')) is distinct from '30cdfa4175f331b3f9be98b4715569e7'
 or (select md5(prosrc) from pg_proc where oid=to_regprocedure('gh_private.crm_source_blocks_contact(uuid,uuid)')) is distinct from '33ffa7207e89fd730f1c02d0992471d2'
 then raise exception 'Unreviewed base schema; review prerequisites before agent candidate'; end if;
end $$;

create role gh_agent_executor nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant usage on schema public,gh_private,auth to gh_agent_executor;
grant execute on function auth.uid(),auth.jwt(),gh_private.has_permission(uuid,text),
 public.gh_crm_ready(uuid,uuid),gh_private.crm_valid_business_id(text) to gh_agent_executor;
insert into public.roles(code,label) values ('sales_agent','B2B Sales Agent (restricted)');
insert into public.permissions(code,label) values
 ('agent.queue_read','Read approved assigned agent queue'),
 ('agent.prep_write','Write sourced internal preparation only');
insert into public.role_permissions(role_code,permission_code) values
 ('sales_agent','agent.queue_read'),('sales_agent','agent.prep_write');
alter table public.role_permissions add constraint agent_permission_mapping_exclusive
 check((role_code='sales_agent' and permission_code in ('agent.queue_read','agent.prep_write'))
    or (role_code<>'sales_agent' and permission_code not in ('agent.queue_read','agent.prep_write')));

create table gh_private.agent_mandates(
 organization_id uuid not null,
 agent_id uuid not null,
 approved_by uuid not null,
 approved_catalog_id uuid not null,
 starts_at timestamptz not null,
 expires_at timestamptz not null,
 enabled boolean not null default false,
 write_enabled boolean not null default false,
 external_enabled boolean not null default false check(not external_enabled),
 primary key(organization_id,agent_id),
 unique(agent_id),
 foreign key(organization_id,agent_id) references public.memberships(organization_id,profile_id),
 foreign key(organization_id,approved_by) references public.memberships(organization_id,profile_id),
 foreign key(organization_id,approved_catalog_id) references public.commercial_catalog_releases(organization_id,catalog_id),
 check(agent_id<>approved_by and expires_at>starts_at and expires_at<=starts_at+interval '14 days')
);
alter table gh_private.agent_mandates enable row level security;
revoke all on gh_private.agent_mandates from public,anon,authenticated,service_role,gh_agent_executor;

-- Exclusive membership-role assignment. An agent cannot be added to existing sales,
-- finance, management, or other roles, or acquire a second role in any organization.
create function gh_private.agent_role_exclusive() returns trigger
 language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and (old.role_code='sales_agent' or new.role_code='sales_agent'
  or exists(select 1 from gh_private.agent_mandates a where a.agent_id in (old.profile_id,new.profile_id))) then
  raise exception 'Reserved agent role cannot be reassigned' using errcode='42501';
 end if;
 perform 1 from public.profiles where id=new.profile_id for update;
 if exists(select 1 from gh_private.agent_mandates a where a.agent_id=new.profile_id
    and (new.role_code<>'sales_agent' or a.organization_id<>new.organization_id)) then
  raise exception 'Reserved agent identity cannot be upgraded' using errcode='42501';
 end if;
 if exists(select 1 from public.membership_roles r where r.profile_id=new.profile_id
    and ((new.role_code='sales_agent') or r.role_code='sales_agent')) then
  raise exception 'Agent role must be exclusive' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function gh_private.agent_role_exclusive() from public,anon,authenticated,service_role,gh_agent_executor;
create trigger agent_role_exclusive before insert or update on public.membership_roles
 for each row execute function gh_private.agent_role_exclusive();

-- Definer only to check private governance/RBAC metadata, never to read customer records.
create function gh_private.agent_valid_subject(p_org uuid,p_subject uuid,p_write boolean) returns boolean
 language sql stable security definer set search_path='' as $$
 select exists(
  select 1 from gh_private.agent_mandates a
  join public.organizations o on o.id=a.organization_id and o.active
  join public.memberships m on(m.organization_id,m.profile_id)=(a.organization_id,a.agent_id) and m.status='active'
  join public.memberships approver on(approver.organization_id,approver.profile_id)=(a.organization_id,a.approved_by) and approver.status='active'
  where a.organization_id=p_org and a.agent_id=p_subject and a.enabled
   and (not p_write or a.write_enabled) and a.starts_at<=statement_timestamp() and a.expires_at>statement_timestamp()
   and a.external_enabled=false
   and (select count(*) from public.memberships x where x.profile_id=p_subject)=1
   and (select count(*) from public.membership_roles x where x.profile_id=p_subject)=1
   and exists(select 1 from public.membership_roles x where x.organization_id=p_org and x.profile_id=p_subject and x.role_code='sales_agent')
   and not exists(select 1 from public.role_permissions x where x.role_code='sales_agent' and x.permission_code not in ('agent.queue_read','agent.prep_write'))
   and exists(select 1 from public.membership_roles r join public.role_permissions rp on rp.role_code=r.role_code
     where r.organization_id=p_org and r.profile_id=a.approved_by and rp.permission_code='management.write')
 );
$$;
revoke all on function gh_private.agent_valid_subject(uuid,uuid,boolean) from public,anon,authenticated,service_role,gh_agent_executor;
create function gh_private.agent_can(p_org uuid,p_write boolean) returns boolean
 language sql stable security definer set search_path='' as $$
 select coalesce(auth.uid() is not null and gh_private.active_member(p_org)
 and gh_private.has_permission(p_org,case when p_write then 'agent.prep_write' else 'agent.queue_read' end)
 and gh_private.agent_valid_subject(p_org,auth.uid(),p_write),false);
$$;
revoke all on function gh_private.agent_can(uuid,boolean) from public,anon,authenticated,service_role,gh_agent_executor;
grant execute on function gh_private.agent_can(uuid,boolean) to gh_agent_executor;

-- Prevent the dedicated agent from renaming its own profile through the generic UI.
create function gh_private.agent_is_reserved() returns boolean
 language sql stable security definer set search_path='' as $$
 select exists(select 1 from gh_private.agent_mandates a where a.agent_id=auth.uid())
 or exists(select 1 from public.membership_roles r where r.profile_id=auth.uid() and r.role_code='sales_agent');
$$;
revoke all on function gh_private.agent_is_reserved() from public,anon,authenticated,service_role,gh_agent_executor;
grant execute on function gh_private.agent_is_reserved() to authenticated;
create policy agent_prevent_profile_rename on public.profiles as restrictive for update to authenticated
 using(not gh_private.agent_is_reserved()) with check(not gh_private.agent_is_reserved());

-- Allocation is a separate human/admin workflow. Existing guard is preserved, with
-- the agent added as an eligible target ONLY under a valid mandate. No agent grant to assign.
create function gh_private.agent_allocatable(p_org uuid,p_subject uuid) returns boolean
 language sql stable security definer set search_path='' as $$
 select coalesce((gh_private.has_permission(p_org,'management.write')
    or (auth.uid() is null and session_user=current_user))
   and gh_private.agent_valid_subject(p_org,p_subject,false),false);
$$;
revoke all on function gh_private.agent_allocatable(uuid,uuid) from public,anon,authenticated,service_role,gh_agent_executor;
grant execute on function gh_private.agent_allocatable(uuid,uuid) to authenticated;
create or replace function gh_private.crm_guard_company() returns trigger
 language plpgsql security invoker set search_path='' as $$
declare authorized_allocator boolean;
begin
 if old.status='ESTO' and new.status<>'ESTO' then
  raise exception 'Marketing opt-out cannot be removed by ordinary CRM actions' using errcode='23514';
 end if;
 if old.assigned_to is distinct from new.assigned_to then
  if old.assigned_to is not null and old.assigned_to is distinct from auth.uid() then
   raise exception 'Queue assignment is not owned by caller' using errcode='42501';
  end if;
  if new.assigned_to is not null and new.assigned_to is distinct from auth.uid() then
   authorized_allocator := (auth.uid() is null and current_user=pg_get_userbyid((select relowner from pg_catalog.pg_class where oid='public.crm_companies'::regclass)))
    or (gh_private.has_permission(new.organization_id,'management.write') and gh_private.has_permission(new.organization_id,'sales.read'));
   if not coalesce(authorized_allocator,false) or old.assigned_to is not null then
    raise exception 'Only an authorized allocator may assign an unassigned company' using errcode='42501';
   end if;
   if new.approval_revision is distinct from old.approval_revision or not gh_private.crm_preassignment_ready(old.organization_id,old.id) then
    raise exception 'Current approval and all contact checks required before allocation' using errcode='23514';
   end if;
   if not exists(select 1 from public.memberships m join public.organizations o on o.id=m.organization_id
      join public.membership_roles mr on(mr.organization_id,mr.profile_id)=(m.organization_id,m.profile_id)
      where m.organization_id=new.organization_id and m.profile_id=new.assigned_to and m.status='active' and o.active
      and (mr.role_code='sales' or (mr.role_code='sales_agent' and gh_private.agent_allocatable(new.organization_id,new.assigned_to)))) then
    raise exception 'Active authorized sales member required' using errcode='42501';
   end if;
  end if;
 end if;
 return new;
end $$;

-- Minimal executor's RLS grants. Direct authenticated agent sessions retain NO sales.*
-- permissions; the private no-login executor cannot be assumed by API users.
grant select on public.crm_companies,public.prospects,public.prospect_reviews,
 public.prospect_verifications,
 public.memberships,public.organizations,public.commercial_catalog_versions,
 public.commercial_catalog_releases,public.commercial_products,public.prospect_research to gh_agent_executor;
grant select(organization_id,source_kind,linked_company_id,business_id,domain,name) on public.crm_intake_records to gh_agent_executor;
grant select(organization_id,company_id) on public.suppression_list to gh_agent_executor;
grant select on gh_private.commercial_active_catalogs to gh_agent_executor;
grant update(next_action) on public.crm_companies to gh_agent_executor;
grant insert(organization_id,prospect_id,actor_id,source_url,finding) on public.prospect_research to gh_agent_executor;

create policy agent_company_read on public.crm_companies for select to gh_agent_executor
 using(gh_private.agent_can(organization_id,false) and assigned_to=auth.uid());
create policy agent_company_next_action on public.crm_companies for update to gh_agent_executor
 using(gh_private.agent_can(organization_id,true) and assigned_to=auth.uid())
 with check(gh_private.agent_can(organization_id,true) and assigned_to=auth.uid());
create policy agent_prospect_read on public.prospects for select to gh_agent_executor
 using(gh_private.agent_can(organization_id,false) and assigned_to=auth.uid()
  and exists(select 1 from public.crm_companies c where(c.organization_id,c.id)=(prospects.organization_id,prospects.company_id)));
create policy agent_verification_read on public.prospect_verifications for select to gh_agent_executor
 using(exists(select 1 from public.prospects p where(p.organization_id,p.id)=(prospect_verifications.organization_id,prospect_verifications.prospect_id)));
create policy agent_review_read on public.prospect_reviews for select to gh_agent_executor
 using(exists(select 1 from public.prospects p where(p.organization_id,p.id)=(prospect_reviews.organization_id,prospect_reviews.prospect_id)));
create policy agent_research_read on public.prospect_research for select to gh_agent_executor
 using(exists(select 1 from public.prospects p where(p.organization_id,p.id)=(prospect_research.organization_id,prospect_research.prospect_id)));
create policy agent_research_write on public.prospect_research for insert to gh_agent_executor
 with check(gh_private.agent_can(organization_id,true) and actor_id=auth.uid()
  and exists(select 1 from public.prospects p where(p.organization_id,p.id)=(prospect_research.organization_id,prospect_research.prospect_id)
   and public.gh_crm_ready(p.organization_id,p.company_id)));
-- Full suppression/intake visibility within the authorized org is needed to evaluate
-- canonical company/name/domain checks. No RPC returns raw rows from these tables.
create policy agent_suppression_check on public.suppression_list for select to gh_agent_executor
 using(gh_private.agent_can(organization_id,false));
create policy agent_intake_check on public.crm_intake_records for select to gh_agent_executor
 using(gh_private.agent_can(organization_id,false) and source_kind='suppression');
create policy agent_membership_read on public.memberships for select to gh_agent_executor
 using(profile_id=auth.uid() and gh_private.agent_can(organization_id,false));
create policy agent_organization_read on public.organizations for select to gh_agent_executor
 using(gh_private.agent_can(id,false));
create policy agent_catalog_version_read on public.commercial_catalog_versions for select to gh_agent_executor
 using(gh_private.agent_can(organization_id,false));
create policy agent_catalog_release_read on public.commercial_catalog_releases for select to gh_agent_executor
 using(gh_private.agent_can(organization_id,false));
create policy agent_catalog_product_read on public.commercial_products for select to gh_agent_executor
 using(gh_private.agent_can(organization_id,false));
create policy agent_catalog_pointer_read on gh_private.commercial_active_catalogs for select to gh_agent_executor
 using(gh_private.agent_can(organization_id,false));

create function gh_private.agent_catalog_id(p_org uuid) returns uuid
 language sql stable security definer set search_path='' as $$
 select a.approved_catalog_id from gh_private.agent_mandates a
 where a.organization_id=p_org and a.agent_id=auth.uid() and gh_private.agent_can(p_org,false);
$$;
revoke all on function gh_private.agent_catalog_id(uuid) from public,anon,authenticated,service_role,gh_agent_executor;
grant execute on function gh_private.agent_catalog_id(uuid) to gh_agent_executor;

-- The existing cold-contact candidate rejects explicit source denials, even in prospect
-- records. Agents receive no raw CRM/contact/history access. This private
-- predicate is intentionally stricter than the operator reconciliation exception:
-- it treats all explicit denials (including derived pending markers) as blockers.
create function gh_private.agent_source_clear(p_org uuid,p_company uuid) returns boolean
 language sql stable security definer set search_path='' as $$
 select gh_private.agent_can(p_org,false) and exists (
  select 1 from public.crm_companies c join public.prospects p
   on (p.organization_id,p.company_id)=(c.organization_id,c.id)
  where c.organization_id=p_org and c.id=p_company
   and c.assigned_to=auth.uid() and p.assigned_to=auth.uid()
   and exists(select 1 from public.crm_contacts k where (k.organization_id,k.company_id)=(c.organization_id,c.id)
    and (btrim(k.email) ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      or length(regexp_replace(k.phone,'[^0-9]','','g')) between 7 and 15))
   and not exists(select 1 from public.crm_contact_history h where (h.organization_id,h.company_id)=(c.organization_id,c.id))
   and not exists(select 1 from public.crm_intake_records s where s.organization_id=c.organization_id
    and (s.linked_company_id=c.id or s.business_id=c.business_id
      or (length(s.domain)>0 and s.domain=c.website_domain)
      or lower(regexp_replace(s.name,'[^[:alnum:]]','','g'))=lower(regexp_replace(c.name,'[^[:alnum:]]','','g')))
    and (s.source_kind='suppression'
      or upper(btrim(coalesce(s.raw_record->>'contact_permission',''))) in ('EI','NO','FALSE','ESTO','BLOCKED','DENIED')
      or upper(btrim(coalesce(s.raw_record->>'contact_allowed',''))) in ('EI','NO','FALSE','ESTO','BLOCKED','DENIED')))
 );
$$;
revoke all on function gh_private.agent_source_clear(uuid,uuid) from public,anon,authenticated,service_role,gh_agent_executor;
grant execute on function gh_private.agent_source_clear(uuid,uuid) to gh_agent_executor;

-- Internal idempotency metadata, not a second CRM. No customer note copy or send status.
create table gh_private.agent_preparation_requests(
 organization_id uuid not null,agent_id uuid not null,request_id uuid not null,
 company_id uuid not null,prep_hash bytea not null, research_id uuid,
 created_at timestamptz not null default clock_timestamp(),
 primary key(organization_id,agent_id,request_id),
 foreign key(organization_id,agent_id) references public.memberships(organization_id,profile_id),
 foreign key(organization_id,company_id) references public.crm_companies(organization_id,id)
);
alter table gh_private.agent_preparation_requests enable row level security;
revoke all on gh_private.agent_preparation_requests from public,anon,authenticated,service_role,gh_agent_executor;
grant select,insert,update(research_id) on gh_private.agent_preparation_requests to gh_agent_executor;
create policy agent_request_read on gh_private.agent_preparation_requests for select to gh_agent_executor
 using(agent_id=auth.uid() and gh_private.agent_can(organization_id,false));
create policy agent_request_insert on gh_private.agent_preparation_requests for insert to gh_agent_executor
 with check(agent_id=auth.uid() and gh_private.agent_can(organization_id,true));
create policy agent_request_update on gh_private.agent_preparation_requests for update to gh_agent_executor
 using(agent_id=auth.uid() and gh_private.agent_can(organization_id,true))
 with check(agent_id=auth.uid() and gh_private.agent_can(organization_id,true));

-- Exactly three API RPCs; no generic query, no arbitrary stage, contact, offer or outbound operation.
create function public.gh_agent_queue(p_org uuid,p_limit integer default 20)
 returns table(company_id uuid,prospect_id uuid,name text,municipality text,business_id text,next_action text,approval_revision bigint)
 language plpgsql security definer set search_path='' as $$
begin
 if not gh_private.agent_can(p_org,false) then raise exception 'Agent access denied' using errcode='42501';end if;
 if p_limit is null or p_limit not between 1 and 50 then raise exception 'Invalid limit' using errcode='22023';end if;
 return query select c.id,p.id,c.name,c.municipality,c.business_id,c.next_action,c.approval_revision
 from public.crm_companies c join public.prospects p on(p.organization_id,p.company_id)=(c.organization_id,c.id)
 where c.organization_id=p_org and c.assigned_to=auth.uid() and p.assigned_to=auth.uid()
  and public.gh_crm_ready(p_org,c.id) and gh_private.agent_source_clear(p_org,c.id)
 order by c.queue_priority nulls last,c.id limit p_limit;
end $$;
create function public.gh_agent_catalog(p_org uuid)
 returns table(catalog_id uuid,version integer,terms text,product_code text,name text,description text,unit text,net_cents bigint,tax_basis_points integer)
 language plpgsql security definer set search_path='' as $$
begin
 if not gh_private.agent_can(p_org,false) then raise exception 'Agent access denied' using errcode='42501';end if;
 return query select v.id,v.version,v.terms,p.code,p.name,p.description,p.unit,p.net_unit_cents,p.tax_basis_points
 from gh_private.commercial_active_catalogs a
 join public.commercial_catalog_versions v on(v.organization_id,v.id)=(a.organization_id,a.catalog_id)
 join public.commercial_catalog_releases r on(r.organization_id,r.catalog_id)=(v.organization_id,v.id)
 join public.commercial_products p on(p.organization_id,p.catalog_id)=(v.organization_id,v.id)
 where a.organization_id=p_org and a.code='GROWTH_PILOT' and v.code=a.code and v.version=a.catalog_version
  and a.catalog_id=gh_private.agent_catalog_id(p_org) and p.code='GROWTH_PILOT_3KK'
  and (select count(*) from public.commercial_products x where(x.organization_id,x.catalog_id)=(v.organization_id,v.id))=1;
 if not found then raise exception 'Approved mandate catalog is not current' using errcode='42501';end if;
end $$;
create function public.gh_agent_prepare(p_org uuid,p_company uuid,p_request uuid,p_revision bigint,p_source text,p_finding text,p_next_action text)
 returns table(research_id uuid,source_url text,finding text,next_action text)
 language plpgsql security definer set search_path='' as $$
declare v_pid uuid; v_revision bigint; v_hash bytea; v_previous gh_private.agent_preparation_requests%rowtype;
 v_research uuid; v_inserted integer;
begin
 if not gh_private.agent_can(p_org,true) then raise exception 'Agent write denied' using errcode='42501';end if;
 if p_request is null or p_company is null or p_revision is null or
  p_source is null or length(p_source)>2000 or p_source !~ '^https://[^[:space:]@/]+(/[^[:space:]]*)?$'
  or p_finding is null or length(btrim(p_finding)) not between 1 and 2000
  or p_next_action is null or length(btrim(p_next_action)) not between 1 and 500
 then raise exception 'Invalid preparation input' using errcode='22023';end if;
 -- Enforce exact active, approved, mandated catalog even for internal preparation.
 perform 1 from public.gh_agent_catalog(p_org);
 select c.approval_revision into v_revision from public.crm_companies c
  where c.organization_id=p_org and c.id=p_company and c.assigned_to=auth.uid() for update;
 if not found or v_revision is distinct from p_revision or not public.gh_crm_ready(p_org,p_company)
  or not gh_private.agent_source_clear(p_org,p_company)
 then raise exception 'Company not currently eligible or revision changed' using errcode='42501';end if;
 select p.id into v_pid from public.prospects p where p.organization_id=p_org and p.company_id=p_company and p.assigned_to=auth.uid();
 if not found then raise exception 'Prospect assignment mismatch' using errcode='42501';end if;
 v_hash:=sha256(convert_to(jsonb_build_array(p_company,p_revision,p_source,p_finding,p_next_action)::text,'UTF8'));
 insert into gh_private.agent_preparation_requests(organization_id,agent_id,request_id,company_id,prep_hash)
 values(p_org,auth.uid(),p_request,p_company,v_hash) on conflict do nothing;
 get diagnostics v_inserted=row_count;
 if v_inserted=0 then
  select * into v_previous from gh_private.agent_preparation_requests a
   where a.organization_id=p_org and a.agent_id=auth.uid() and a.request_id=p_request;
  if not found or v_previous.prep_hash is distinct from v_hash or v_previous.research_id is null
   then raise exception 'Request key conflict' using errcode='23505';end if;
  v_research:=v_previous.research_id;
 else
  insert into public.prospect_research(organization_id,prospect_id,actor_id,source_url,finding)
   values(p_org,v_pid,auth.uid(),p_source,p_finding) returning id into v_research;
  update public.crm_companies c set next_action=p_next_action where c.organization_id=p_org and c.id=p_company;
  if not found then raise exception 'CRM write unavailable' using errcode='42501';end if;
  update gh_private.agent_preparation_requests a set research_id=v_research
   where a.organization_id=p_org and a.agent_id=auth.uid() and a.request_id=p_request;
  if not found then raise exception 'Request log unavailable' using errcode='42501';end if;
 end if;
 return query select r.id,r.source_url,r.finding,c.next_action from public.prospect_research r
 join public.crm_companies c on c.organization_id=r.organization_id and c.id=p_company
 where r.organization_id=p_org and r.prospect_id=v_pid and r.id=v_research and r.actor_id=auth.uid();
 if not found or not gh_private.agent_can(p_org,true) or not gh_private.agent_source_clear(p_org,p_company)
 then raise exception 'Readback unavailable or permission changed' using errcode='42501';end if;
end $$;
-- Privileged setup can change ownership; the runtime function owner cannot bypass RLS.
alter function public.gh_agent_queue(uuid,integer) owner to gh_agent_executor;
alter function public.gh_agent_catalog(uuid) owner to gh_agent_executor;
alter function public.gh_agent_prepare(uuid,uuid,uuid,bigint,text,text,text) owner to gh_agent_executor;
revoke all on function public.gh_agent_queue(uuid,integer),public.gh_agent_catalog(uuid),
 public.gh_agent_prepare(uuid,uuid,uuid,bigint,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.gh_agent_queue(uuid,integer),public.gh_agent_catalog(uuid),
 public.gh_agent_prepare(uuid,uuid,uuid,bigint,text,text,text) to authenticated;
commit;
