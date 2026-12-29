-- Additive research assignment workflow; canonical CRM companies and existing
-- work_tasks remain the source of identity and scheduling. No sales grants,
-- review approval, contact events or outbound action. Production work_tasks
-- exists; the historical migration chain is reconciled separately.
begin;

create table public.crm_research_assignments (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 company_id uuid not null,
 assigned_to uuid not null,
 work_task_id uuid not null references public.work_tasks(id),
 batch_no smallint not null check(batch_no between 1 and 999),
 position integer not null check(position between 1 and 10000),
 source_url text not null default '' check(length(source_url)<=1000 and
  (source_url='' or source_url ~ '^https://[^[:space:]@/]+(/[^[:space:]]*)?$')),
 finding text not null default '' check(length(finding)<=2000),
 contact_hint text not null default '' check(length(contact_hint)<=500),
 assessment text not null default 'pending' check(assessment in ('pending','evidence','blocker')),
 state text not null default 'open' check(state in ('open','submitted')),
 revision bigint not null default 1 check(revision>=1),
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 submitted_at timestamptz,
 unique(organization_id,company_id,assigned_to),
 unique(work_task_id,position),
 foreign key(organization_id,company_id) references public.crm_companies(organization_id,id),
 foreign key(organization_id,assigned_to) references public.memberships(organization_id,profile_id),
 check((state='open' and submitted_at is null) or
       (state='submitted' and submitted_at is not null and length(btrim(finding))>0
        and (assessment='blocker' or (assessment='evidence' and source_url<>''))))
);
create index crm_research_assignments_owner_idx on public.crm_research_assignments(organization_id,assigned_to,batch_no,position);
alter table public.crm_research_assignments enable row level security;
revoke all on public.crm_research_assignments from public,anon,authenticated,service_role;
grant select on public.crm_research_assignments to authenticated;
grant update(source_url,finding,contact_hint,assessment,state) on public.crm_research_assignments to authenticated;

-- The management-only operator sees her own linked assignments. An authorized
-- manager with BOTH management and sales rights can read handoffs, not edit
-- another user's evidence. Existing CRM and work-task permissions are unchanged.
create policy research_assignment_read on public.crm_research_assignments
for select to authenticated using(
 gh_private.has_permission(organization_id,'management.read')
 and (assigned_to=auth.uid() or
   (gh_private.has_permission(organization_id,'management.write') and gh_private.has_permission(organization_id,'sales.read')))
 and exists(select 1 from public.work_tasks t
   where t.id=work_task_id and t.organization_id=crm_research_assignments.organization_id
     and t.assigned_to=crm_research_assignments.assigned_to and t.status<>'cancelled')
);
create policy research_assignment_update on public.crm_research_assignments
for update to authenticated using(
 assigned_to=auth.uid() and state='open'
 and gh_private.has_permission(organization_id,'management.read')
 and gh_private.has_permission(organization_id,'management.write')
 and exists(select 1 from public.work_tasks t
   where t.id=work_task_id and t.organization_id=crm_research_assignments.organization_id
     and t.assigned_to=crm_research_assignments.assigned_to and t.status<>'cancelled')
) with check(
 assigned_to=auth.uid()
 and gh_private.has_permission(organization_id,'management.read')
 and gh_private.has_permission(organization_id,'management.write')
 and exists(select 1 from public.work_tasks t
   where t.id=work_task_id and t.organization_id=crm_research_assignments.organization_id
     and t.assigned_to=crm_research_assignments.assigned_to and t.status<>'cancelled')
);

create function gh_private.research_assignment_guard() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.work_tasks t where t.id=new.work_task_id
   and t.organization_id=new.organization_id and t.assigned_to=new.assigned_to and t.status<>'cancelled') then
  raise exception 'Research assignment must reference its own active work task' using errcode='23514';
 end if;
 if tg_op='INSERT' then
  -- Assignments are operator-provisioned, never self-claimed by a client.
  if new.state<>'open' or new.revision<>1 or new.submitted_at is not null
   or new.source_url<>'' or new.finding<>'' or new.contact_hint<>'' or new.assessment<>'pending'
  then raise exception 'New assignment must begin as unreviewed research' using errcode='23514'; end if;
  return new;
 end if;
 if (new.id,new.organization_id,new.company_id,new.assigned_to,new.work_task_id,new.batch_no,new.position,new.created_at)
  is distinct from (old.id,old.organization_id,old.company_id,old.assigned_to,old.work_task_id,old.batch_no,old.position,old.created_at)
  or old.state<>'open' or auth.uid() is distinct from old.assigned_to
 then raise exception 'Immutable scope, own open research required' using errcode='42501'; end if;
 new.revision:=old.revision+1;
 new.updated_at:=clock_timestamp();
 new.submitted_at:=case when new.state='submitted' then clock_timestamp() else null end;
 return new;
end $$;
revoke all on function gh_private.research_assignment_guard() from public,anon,authenticated,service_role;
create trigger research_assignment_guard before insert or update on public.crm_research_assignments
 for each row execute function gh_private.research_assignment_guard();

-- Only curated company identity and the assignment's own evidence are
-- projected. No raw intake record, contact history, private contact details,
-- financial data or eligibility fields are writable through this view.
create view public.crm_research_workspace with(security_invoker=true) as
select a.id,a.organization_id,a.company_id,a.assigned_to,a.work_task_id,a.batch_no,a.position,
 a.source_url,a.finding,a.contact_hint,a.assessment,a.state,a.revision,a.updated_at,a.submitted_at,
 c.name as company_name,c.business_id,c.website_domain,c.municipality,c.industry,c.employees,c.status as crm_status,
 t.title as task_title,t.due_at as task_due_at
from public.crm_research_assignments a
join public.crm_companies c on (c.organization_id,c.id)=(a.organization_id,a.company_id)
join public.work_tasks t on t.id=a.work_task_id and t.organization_id=a.organization_id and t.assigned_to=a.assigned_to
where t.status<>'cancelled';
revoke all on public.crm_research_workspace from public,anon,authenticated,service_role;
grant select on public.crm_research_workspace to authenticated;
commit;
