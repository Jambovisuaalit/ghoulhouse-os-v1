-- Candidate only: work_tasks exists outside the canonical migration chain.
-- No changes to existing task policies, status transitions, roles or outbound actions.
begin;

-- Caller-owned projection, with underlying work/sales RLS still in force.
create view public.gh_next_action_tasks with (security_invoker=true) as
 select 'work'::text as kind,id,organization_id,assigned_to,title,description,status,due_at,priority,null::uuid as prospect_id
 from public.work_tasks
 where assigned_to=auth.uid() and gh_private.active_member(organization_id)
 union all
 select 'sales'::text,id,organization_id,assigned_to,title,null::text,status,due_at,3::integer,prospect_id
 from public.sales_tasks
 where assigned_to=auth.uid() and gh_private.has_permission(organization_id,'sales.read');
revoke all on public.gh_next_action_tasks from public,anon,authenticated,service_role;
grant select on public.gh_next_action_tasks to authenticated;

create table public.next_action_context (
 organization_id uuid not null references public.organizations(id),
 assigned_to uuid not null,
 kind text not null check(kind in ('work','sales')),
 task_id uuid not null,
 customer_impact smallint check(customer_impact between 0 and 3),
 dependencies jsonb not null default '[]' check(jsonb_typeof(dependencies)='array' and jsonb_array_length(dependencies)<=20),
 revision integer not null default 1 check(revision>0),
 updated_at timestamptz not null default clock_timestamp(),
 primary key(organization_id,assigned_to,kind,task_id),
 foreign key(organization_id,assigned_to) references public.memberships(organization_id,profile_id)
);
alter table public.next_action_context enable row level security;
revoke all on public.next_action_context from public,anon,authenticated,service_role;
grant select on public.next_action_context to authenticated;
grant insert(organization_id,assigned_to,kind,task_id,customer_impact,dependencies) on public.next_action_context to authenticated;
grant update(customer_impact,dependencies) on public.next_action_context to authenticated;
create policy next_action_own on public.next_action_context for all to authenticated
 using(assigned_to=auth.uid() and exists(select 1 from public.gh_next_action_tasks t
   where (t.organization_id,t.kind,t.id)=(next_action_context.organization_id,next_action_context.kind,next_action_context.task_id)))
 with check(assigned_to=auth.uid() and exists(select 1 from public.gh_next_action_tasks t
   where (t.organization_id,t.kind,t.id)=(next_action_context.organization_id,next_action_context.kind,next_action_context.task_id)));

create function gh_private.next_action_context_guard() returns trigger
language plpgsql security invoker set search_path='' as $$
declare dependency jsonb; seen text[]:=array[]::text[]; edge text;
begin
 if current_setting('transaction_isolation')<>'read committed' then
  raise exception 'Planning edits require read committed isolation' using errcode='25001';end if;
 -- Serialize graph writes per tenant/actor to prevent concurrent A→B/B→A cycles.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.organization_id::text||new.assigned_to::text,0));
 if new.assigned_to is distinct from auth.uid() or not exists(select 1 from public.gh_next_action_tasks t
   where (t.organization_id,t.kind,t.id)=(new.organization_id,new.kind,new.task_id)
     and t.status in('open','in_progress')) then
  raise exception 'Own active task required' using errcode='42501';
 end if;
 if tg_op='UPDATE' then
  if (old.organization_id,old.assigned_to,old.kind,old.task_id) is distinct from
     (new.organization_id,new.assigned_to,new.kind,new.task_id) then
   raise exception 'Immutable task scope' using errcode='42501';end if;
  new.revision:=old.revision+1;
 end if;
 for dependency in select value from jsonb_array_elements(new.dependencies) loop
  if jsonb_typeof(dependency)<>'object' or not (dependency ?& array['kind','id'])
    or (select count(*) from jsonb_object_keys(dependency))<>2
    or dependency->>'kind' not in('work','sales') then
   raise exception 'Invalid dependency' using errcode='23514';end if;
  edge:=(dependency->>'kind')||':'||(dependency->>'id')::uuid::text;
  if edge=any(seen) or edge=new.kind||':'||new.task_id::text then
   raise exception 'Duplicate or self dependency' using errcode='23514';end if;
  seen:=array_append(seen,edge);
  if not exists(select 1 from public.gh_next_action_tasks t where t.organization_id=new.organization_id
      and t.kind=dependency->>'kind' and t.id=(dependency->>'id')::uuid and t.status<>'cancelled') then
   raise exception 'Dependency must be a visible own task in the same organization' using errcode='23514';end if;
 end loop;
 if exists(
  with recursive walk(kind,id) as (
   select value->>'kind',(value->>'id')::uuid from jsonb_array_elements(new.dependencies)
   union
   select dep->>'kind',(dep->>'id')::uuid from walk w
    join public.next_action_context c on c.organization_id=new.organization_id and c.assigned_to=new.assigned_to
     and c.kind=w.kind and c.task_id=w.id
    cross join lateral jsonb_array_elements(c.dependencies) dep
  ) select 1 from walk where kind=new.kind and id=new.task_id
 ) then raise exception 'Dependency cycle' using errcode='23514';end if;
 new.updated_at:=clock_timestamp();
 return new;
end $$;
revoke all on function gh_private.next_action_context_guard() from public,anon,authenticated,service_role;
create trigger next_action_context_guard before insert or update on public.next_action_context
 for each row execute function gh_private.next_action_context_guard();

-- Optimistic revision check, no hidden owner/tenant supplied by the browser.
create function public.gh_save_next_action_context(p_org uuid,p_kind text,p_task uuid,p_impact integer,p_dependencies jsonb,p_revision integer)
 returns integer language plpgsql security invoker set search_path='' as $$
declare result integer;
begin
 if auth.uid() is null or not gh_private.active_member(p_org) then raise exception 'Membership required' using errcode='42501';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_org::text||auth.uid()::text,0));
 if p_revision=0 then
  insert into public.next_action_context(organization_id,assigned_to,kind,task_id,customer_impact,dependencies)
   values(p_org,auth.uid(),p_kind,p_task,p_impact,p_dependencies) returning revision into result;
 else
  update public.next_action_context set customer_impact=p_impact,dependencies=p_dependencies
   where organization_id=p_org and assigned_to=auth.uid() and kind=p_kind and task_id=p_task and revision=p_revision
   returning revision into result;
 end if;
 if result is null then raise exception 'Task planning changed' using errcode='40001';end if;
 return result;
end $$;
revoke all on function public.gh_save_next_action_context(uuid,text,uuid,integer,jsonb,integer) from public,anon,authenticated,service_role;
grant execute on function public.gh_save_next_action_context(uuid,text,uuid,integer,jsonb,integer) to authenticated;

-- One statement/snapshot for tasks and planning metadata; never mix tenants or
-- rank a silently truncated queue. Include done/cancelled nodes to resolve edges.
create function public.gh_next_action_snapshot(p_org uuid) returns jsonb
 language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not gh_private.active_member(p_org) then raise exception 'Membership required' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) into result from (
  select t.*,c.customer_impact,c.dependencies,c.revision
  from public.gh_next_action_tasks t left join public.next_action_context c
   on (c.organization_id,c.assigned_to,c.kind,c.task_id)=(t.organization_id,t.assigned_to,t.kind,t.id)
  where t.organization_id=p_org order by t.kind,t.id limit 1001
 ) q;
 if jsonb_array_length(result)>1000 then raise exception 'Task scope too large for complete ranking' using errcode='54000';end if;
 return result;
end $$;
revoke all on function public.gh_next_action_snapshot(uuid) from public,anon,authenticated,service_role;
grant execute on function public.gh_next_action_snapshot(uuid) to authenticated;
commit;
