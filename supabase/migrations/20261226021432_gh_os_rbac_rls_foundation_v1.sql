-- Version 1.0.0, forward-only candidate. NOT an applied migration.
-- Generate the final timestamped migration with Supabase CLI before deployment.
-- Assumes Supabase auth.users, auth.uid(), auth.jwt() and API roles exist.
begin;

create schema gh_private;
revoke all on schema gh_private from public, anon, authenticated, service_role;
grant usage on schema gh_private to authenticated;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 200),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  display_name text not null check (length(btrim(display_name)) between 1 and 120),
  created_at timestamptz not null default now()
);
create table public.memberships (
  organization_id uuid not null references public.organizations(id) on delete restrict,
  profile_id uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'active' check (status in ('active','suspended')),
  created_at timestamptz not null default now(),
  primary key (organization_id, profile_id)
);
create index memberships_profile_idx on public.memberships(profile_id, organization_id);
-- Immutable role templates. A role is NOT a global user role: assignments are scoped by membership.
create table public.roles (
  code text primary key check (code ~ '^[a-z][a-z0-9_]*$'),
  label text not null
);
create table public.permissions (
  code text primary key check (code ~ '^[a-z][a-z0-9_]*[.][a-z][a-z0-9_]*$'),
  label text not null
);
create table public.role_permissions (
  role_code text not null references public.roles(code) on delete restrict,
  permission_code text not null references public.permissions(code) on delete restrict,
  primary key (role_code, permission_code)
);
create table public.membership_roles (
  organization_id uuid not null,
  profile_id uuid not null,
  role_code text not null references public.roles(code) on delete restrict,
  granted_at timestamptz not null default now(),
  primary key (organization_id, profile_id, role_code),
  foreign key (organization_id, profile_id)
    references public.memberships(organization_id,profile_id) on delete restrict
);
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  actor_id uuid,
  event text not null,
  subject_id uuid,
  role_code text,
  old_state text,
  new_state text,
  occurred_at timestamptz not null default clock_timestamp()
);
create index audit_logs_org_time_idx on public.audit_logs(organization_id, occurred_at desc);

insert into public.roles(code,label) values
 ('management','Johto'),('sales','Myynti'),('accounts','Asiakkuudet'),
 ('production','Tuotanto'),('finance','Talous'),('hr','Henkilöstöhallinto'),
 ('technical_admin','Tekninen ylläpito');
insert into public.permissions(code,label) values
 ('organization.members_read','Organisaation jäsenluettelo'),
 ('audit.read','Organisaation käyttöoikeusloki'),
 ('management.read','Johdon näkymät'),('management.write','Johdon näkymien muokkaus'),
 ('sales.read','Myynnin luku'),('sales.create','Myynnin luonti'),('sales.update','Myynnin muokkaus'),
 ('accounts.read','Asiakkuuksien luku'),('accounts.create','Asiakkuuksien luonti'),('accounts.update','Asiakkuuksien muokkaus'),
 ('production.read','Tuotannon luku'),('production.create','Tuotannon luonti'),('production.update','Tuotannon muokkaus'),
 ('finance.read','Taloustietojen luku'),('finance.create','Taloustietojen luonti'),('finance.update','Taloustietojen muokkaus'),
 ('hr.read','Henkilöstötietojen luku'),('hr.create','Henkilöstötietojen luonti'),('hr.update','Henkilöstötietojen muokkaus'),
 ('technical.read','Teknisten tietojen luku'),('technical.update','Teknisten tietojen muokkaus');
insert into public.role_permissions(role_code,permission_code) values
 ('management','organization.members_read'),('management','audit.read'),
 ('management','management.read'),('management','management.write'),
 ('sales','sales.read'),('sales','sales.create'),('sales','sales.update'),
 ('accounts','accounts.read'),('accounts','accounts.create'),('accounts','accounts.update'),
 ('production','production.read'),('production','production.create'),('production','production.update'),
 ('finance','finance.read'),('finance','finance.create'),('finance','finance.update'),
 ('hr','hr.read'),('hr','hr.create'),('hr','hr.update'),
 ('technical_admin','technical.read'),('technical_admin','technical.update');

-- One caller-bound predicate. Catalog lookups bypass RLS only inside this private function.
-- No caller-supplied user id, no user-editable metadata, no wildcard permission.
create function gh_private.active_member(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
 select auth.uid() is not null
    and coalesce(auth.jwt()->>'is_anonymous','false') = 'false'
    and exists (
      select 1 from public.memberships m
      join public.organizations o on o.id = m.organization_id
      where m.organization_id = p_org and m.profile_id = auth.uid()
        and m.status = 'active' and o.active
    );
$$;
create function gh_private.has_permission(p_org uuid, p_permission text)
returns boolean language sql stable security definer set search_path = '' as $$
 select gh_private.active_member(p_org) and exists (
   select 1 from public.membership_roles mr
   join public.role_permissions rp on rp.role_code = mr.role_code
   where mr.organization_id = p_org and mr.profile_id = auth.uid()
     and rp.permission_code = p_permission
 );
$$;
revoke all on function gh_private.active_member(uuid) from public, anon, authenticated, service_role;
revoke all on function gh_private.has_permission(uuid,text) from public, anon, authenticated, service_role;
grant execute on function gh_private.active_member(uuid), gh_private.has_permission(uuid,text) to authenticated;

-- API entry point is INVOKER, and the private predicate checks the actual authenticated caller.
create function public.gh_has_permission(p_org uuid, p_permission text)
returns boolean language sql stable security invoker set search_path = '' as $$
 select gh_private.has_permission(p_org,p_permission);
$$;
revoke all on function public.gh_has_permission(uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.gh_has_permission(uuid,text) to authenticated;

-- Baseline: deny all client mutations except updating one's own display name.
-- No client, including management/technical admins, can grant roles or mutate logs.
do $$
declare t text;
begin
 foreach t in array array['organizations','profiles','memberships','roles','permissions','role_permissions','membership_roles','audit_logs'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on table public.%I from public, anon, authenticated, service_role',t);
   execute format('grant select on table public.%I to authenticated',t);
 end loop;
end;
$$;
grant update(display_name) on public.profiles to authenticated;

create policy organizations_read on public.organizations for select to authenticated
 using (gh_private.active_member(id));
create policy profiles_read on public.profiles for select to authenticated
 using (id = (select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false') = 'false');
create policy profiles_update on public.profiles for update to authenticated
 using (id = (select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false') = 'false')
 with check (id = (select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false') = 'false');
create policy memberships_read on public.memberships for select to authenticated
 using (gh_private.active_member(organization_id)
    and (profile_id = (select auth.uid()) or gh_private.has_permission(organization_id,'organization.members_read')));
create policy membership_roles_read on public.membership_roles for select to authenticated
 using (gh_private.active_member(organization_id)
    and (profile_id = (select auth.uid()) or gh_private.has_permission(organization_id,'organization.members_read')));
-- Catalogs contain only generic labels; no organization or user data.
create policy role_catalog_read on public.roles for select to authenticated
 using ((select auth.uid()) is not null and coalesce((select auth.jwt())->>'is_anonymous','false') = 'false');
create policy permission_catalog_read on public.permissions for select to authenticated
 using ((select auth.uid()) is not null and coalesce((select auth.jwt())->>'is_anonymous','false') = 'false');
create policy role_permission_catalog_read on public.role_permissions for select to authenticated
 using ((select auth.uid()) is not null and coalesce((select auth.jwt())->>'is_anonymous','false') = 'false');
create policy audit_read on public.audit_logs for select to authenticated
 using (gh_private.has_permission(organization_id,'audit.read'));

-- Append-only for application clients. Controlled DB operator is the only provisioning path.
-- Log narrow metadata, not HR/financial content, email addresses, tokens or passwords.
create function gh_private.audit_access_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_subject uuid; v_role text; v_old text; v_new text;
begin
 if tg_table_name = 'organizations' then
   if tg_op = 'DELETE' then
     raise exception 'Organizations must be deactivated, not deleted' using errcode = '23514';
   end if;
   if tg_op = 'UPDATE' then
     if old.id <> new.id then raise exception 'Organization identity is immutable'; end if;
     v_old := old.active::text;
   end if;
   v_org := new.id; v_new := new.active::text;
 elsif tg_table_name = 'memberships' then
   if tg_op <> 'INSERT' then v_old := old.status; end if;
   if tg_op = 'DELETE' then
     v_org := old.organization_id; v_subject := old.profile_id;
   else
     if tg_op = 'UPDATE' and (old.organization_id,old.profile_id) is distinct from (new.organization_id,new.profile_id) then
       raise exception 'Membership identity is immutable';
     end if;
     v_org := new.organization_id; v_subject := new.profile_id; v_new := new.status;
   end if;
 elsif tg_table_name = 'membership_roles' then
   if tg_op = 'UPDATE' then raise exception 'Revoke and grant roles separately'; end if;
   if tg_op = 'DELETE' then
     v_org := old.organization_id; v_subject := old.profile_id; v_role := old.role_code; v_old := 'granted';
   else
     v_org := new.organization_id; v_subject := new.profile_id; v_role := new.role_code; v_new := 'granted';
   end if;
 else
   raise exception 'Unsupported audit trigger';
 end if;
 insert into public.audit_logs(organization_id,actor_id,event,subject_id,role_code,old_state,new_state)
 values (v_org,auth.uid(),tg_table_name || '.' || lower(tg_op),v_subject,v_role,v_old,v_new);
 if tg_op = 'DELETE' then return old; end if;
 return new;
end;
$$;
revoke all on function gh_private.audit_access_change() from public, anon, authenticated, service_role;
create trigger audit_organizations after insert or update or delete on public.organizations
 for each row execute function gh_private.audit_access_change();
create trigger audit_memberships after insert or update or delete on public.memberships
 for each row execute function gh_private.audit_access_change();
create trigger audit_membership_roles after insert or update or delete on public.membership_roles
 for each row execute function gh_private.audit_access_change();
commit;
