-- Synthetic local contract only. work_tasks is not in the canonical migration chain.
create table public.work_tasks(
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, assigned_to uuid not null,
 created_by uuid, title text not null, description text, status text not null default 'open',
 due_at timestamptz, completed_at timestamptz, priority integer not null default 3,
 foreign key(organization_id,assigned_to) references public.memberships(organization_id,profile_id)
);
alter table public.work_tasks enable row level security;
grant select on public.work_tasks to authenticated;
grant update(status,completed_at) on public.work_tasks to authenticated;
create policy fixture_work_read on public.work_tasks for select to authenticated
 using(assigned_to=auth.uid() and gh_private.active_member(organization_id));
create policy fixture_work_update on public.work_tasks for update to authenticated
 using(assigned_to=auth.uid() and gh_private.has_permission(organization_id,'management.read') and gh_private.has_permission(organization_id,'management.write'))
 with check(assigned_to=auth.uid() and gh_private.has_permission(organization_id,'management.read') and gh_private.has_permission(organization_id,'management.write'));
