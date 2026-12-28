-- Manager/operator allocation only to an active sales member, only for an
-- unassigned and fully reviewed company. No bypass of suppression, RLS or review.
begin;
alter table public.crm_companies add column queue_priority smallint check(queue_priority between 1 and 3);
comment on column public.crm_companies.queue_priority is 'Verified operational priority: 1 high, 2 medium, 3 low; NULL unknown. Does not grant contact eligibility.';
create function gh_private.crm_preassignment_ready(p_org uuid,p_company uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select coalesce(exists(
  select 1 from public.crm_companies c join public.prospects p
   on(p.organization_id,p.company_id)=(c.organization_id,c.id)
  join lateral(select r.* from public.prospect_reviews r where r.organization_id=p.organization_id and r.prospect_id=p.id order by r.created_at desc,r.id desc limit 1) review on true
  where c.organization_id=p_org and c.id=p_company and c.status='OK' and c.icp_score=100
   and c.customer_check='clear' and c.contact_check='clear' and c.marketing_check='clear'
   and review.decision='OK' and review.company_revision=c.approval_revision
   and not exists(select 1 from public.suppression_list s where(s.organization_id,s.company_id)=(c.organization_id,c.id))
   and not exists(select 1 from public.crm_intake_records s where s.organization_id=c.organization_id and s.source_kind='suppression'
    and (s.linked_company_id=c.id or s.business_id=c.business_id or (length(s.domain)>0 and s.domain=c.website_domain)
     or lower(regexp_replace(s.name,'[^[:alnum:]]','','g'))=lower(regexp_replace(c.name,'[^[:alnum:]]','','g'))))
   and (select count(*) from (select distinct on(v.criterion) v.criterion,v.result,v.created_at from public.prospect_verifications v
    where v.organization_id=p.organization_id and v.prospect_id=p.id order by v.criterion,v.created_at desc,v.id desc) latest
    where latest.result='confirmed' and latest.created_at<=review.created_at)=5
 ),false);
$$;
revoke all on function gh_private.crm_preassignment_ready(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function gh_private.crm_preassignment_ready(uuid,uuid) to authenticated;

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
      -- The actual database owner may perform a requested operator allocation;
      -- normal API sessions must be authenticated managers, never impersonated sellers.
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
         where m.organization_id=new.organization_id and m.profile_id=new.assigned_to and m.status='active' and o.active and mr.role_code='sales') then
       raise exception 'Active sales member required' using errcode='42501';
      end if;
    end if;
  end if;
  return new;
end $$;
revoke all on function gh_private.crm_guard_company() from public,anon,authenticated,service_role;

-- A read-only private queue. Canonical readiness remains unchanged, and the
-- caller's actual auth subject scopes the view regardless of URL parameters.
create view public.crm_personal_sales_queue with(security_invoker=true) as
 select c.id,c.organization_id,c.business_id,c.name,c.status,c.icp_score,c.assigned_to,c.next_action,c.updated_at,master.queue_priority,
 p.id as prospect_id,t.title as task_title,t.due_at as next_due_at,
 case when t.due_at is not null and t.due_at<now() then 0
      when t.due_at is not null and (t.due_at at time zone 'Europe/Helsinki')::date=(now() at time zone 'Europe/Helsinki')::date then 1
      when t.due_at is not null then 2 when length(btrim(c.next_action))>0 then 3 else 4 end as priority_rank
 from public.crm_contactable_companies c join public.crm_companies master on(master.organization_id,master.id)=(c.organization_id,c.id) join public.prospects p on(p.organization_id,p.company_id)=(c.organization_id,c.id)
 left join lateral(select title,due_at from public.sales_tasks t where t.organization_id=c.organization_id and t.prospect_id=p.id and t.assigned_to=auth.uid() and status='open' order by due_at nulls last,id limit 1) t on true
 where c.assigned_to=auth.uid();
revoke all on public.crm_personal_sales_queue from public,anon,authenticated,service_role;
grant select on public.crm_personal_sales_queue to authenticated;
commit;
