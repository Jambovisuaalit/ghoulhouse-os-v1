-- GH_OS_DATABASE_FOUNDATION_V1: technical metadata only. NOT approved for production.
-- Apply after 20261225225813, via the migration ledger, never as a blind rerunnable script.
begin;

-- Entity ids, natural catalog keys, tenant boundaries and grants remain unchanged.
-- Existing creation semantics are preserved: membership_roles.granted_at is its creation time.
alter table public.roles add column created_at timestamptz not null default now();
alter table public.permissions add column created_at timestamptz not null default now();
alter table public.role_permissions add column created_at timestamptz not null default now();

alter table public.organizations add column updated_at timestamptz not null default now();
alter table public.profiles add column updated_at timestamptz not null default now();
alter table public.memberships add column updated_at timestamptz not null default now();
alter table public.roles add column updated_at timestamptz not null default now();
alter table public.permissions add column updated_at timestamptz not null default now();
alter table public.role_permissions add column updated_at timestamptz not null default now();
-- membership_roles is grant/revoke only; audit_logs is append-only for application clients.
-- Neither has a normal update operation, so adding an editable updated_at would be misleading.

create function gh_private.touch_updated_at() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.created_at is distinct from old.created_at then
    raise exception 'Creation timestamp is immutable' using errcode = '23514';
  end if;
  if (to_jsonb(new) - 'updated_at') is distinct from (to_jsonb(old) - 'updated_at') then
    new.updated_at := clock_timestamp();
  else
    new.updated_at := old.updated_at;
  end if;
  return new;
end;
$$;
revoke all on function gh_private.touch_updated_at() from public, anon, authenticated, service_role;

do $$
declare table_name text;
begin
  foreach table_name in array array['organizations','profiles','memberships','roles','permissions','role_permissions'] loop
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function gh_private.touch_updated_at()', table_name);
  end loop;
end;
$$;

-- Backfilled timestamps describe this migration, not unverifiable historical modifications.
comment on column public.organizations.updated_at is 'Database-managed last change; initial backfill is migration time, not historical provenance';
comment on column public.profiles.updated_at is 'Database-managed last change; no-op updates preserve timestamp';
comment on column public.memberships.updated_at is 'Database-managed last change; membership state history remains in audit_logs';
commit;
