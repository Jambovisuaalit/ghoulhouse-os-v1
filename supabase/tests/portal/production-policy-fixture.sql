-- Schema/security statements captured from Supabase migration ledger, 28.12.2026. Actual customer-specific seed data omitted.
-- Dependencies are minimal synthetic stubs. Never run this fixture against a live database.
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth; CREATE SCHEMA gh_private;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
GRANT USAGE ON SCHEMA public,auth TO anon,authenticated;
GRANT EXECUTE ON FUNCTION auth.uid(),auth.jwt() TO anon,authenticated;
CREATE TABLE public.crm_companies(organization_id uuid NOT NULL,id uuid NOT NULL,business_id text,PRIMARY KEY(organization_id,id));
-- 20261228092607 customer_portal_access_v1
create table public.customer_portal_access (
id uuid primary key default gen_random_uuid(),
organization_id uuid not null,
company_id uuid not null,
user_id uuid references auth.users(id) on delete cascade,
invited_email text not null check (invited_email=lower(btrim(invited_email)) and length(invited_email)>3),
status text not null default 'pending' check(status in ('pending','active','revoked')),
created_at timestamptz not null default now(),
activated_at timestamptz,
revoked_at timestamptz,
foreign key (organization_id,company_id) references public.crm_companies(organization_id,id),
unique(organization_id,company_id,invited_email),
unique(organization_id,company_id,user_id),
check(status <> 'active' or (user_id is not null and activated_at is not null and revoked_at is null)),
check(status <> 'revoked' or revoked_at is not null)
);
create index customer_portal_access_user_idx on public.customer_portal_access(user_id) where status='active';
alter table public.customer_portal_access enable row level security;
revoke all on public.customer_portal_access from public,anon,authenticated;
grant select on public.customer_portal_access to authenticated;
grant select,insert,update,delete on public.customer_portal_access to service_role;
create policy customer_portal_access_own_active on public.customer_portal_access for select to authenticated using (user_id=(select auth.uid()) and status='active' and revoked_at is null and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false');

-- 20261228092814 customer_portal_onboarding_v1
create table public.customer_portal_onboarding (
access_id uuid not null references public.customer_portal_access(id) on delete cascade,
onboarding_version integer not null default 1 check(onboarding_version>0),
current_step integer not null default 1 check(current_step between 1 and 5),
started_at timestamptz not null default now(),
completed_at timestamptz,
updated_at timestamptz not null default now(),
primary key(access_id,onboarding_version),
check(completed_at is null or (current_step=5 and completed_at>=started_at))
);
alter table public.customer_portal_onboarding enable row level security;
revoke all on public.customer_portal_onboarding from public,anon,authenticated;
grant select on public.customer_portal_onboarding to authenticated;
grant insert(access_id,onboarding_version,current_step,completed_at),update(current_step,completed_at) on public.customer_portal_onboarding to authenticated;
grant select,insert,update,delete on public.customer_portal_onboarding to service_role;
create policy onboarding_read on public.customer_portal_onboarding for select to authenticated using (exists(select 1 from public.customer_portal_access a where a.id=access_id and a.user_id=(select auth.uid()) and a.status='active' and a.revoked_at is null));
create policy onboarding_insert on public.customer_portal_onboarding for insert to authenticated with check (onboarding_version=1 and exists(select 1 from public.customer_portal_access a where a.id=access_id and a.user_id=(select auth.uid()) and a.status='active' and a.revoked_at is null));
create policy onboarding_update on public.customer_portal_onboarding for update to authenticated using (exists(select 1 from public.customer_portal_access a where a.id=access_id and a.user_id=(select auth.uid()) and a.status='active' and a.revoked_at is null)) with check (onboarding_version=1 and exists(select 1 from public.customer_portal_access a where a.id=access_id and a.user_id=(select auth.uid()) and a.status='active' and a.revoked_at is null));
create function gh_private.portal_onboarding_timestamp() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=clock_timestamp(); if new.completed_at is not null then if tg_op='UPDATE' and old.completed_at is not null then new.completed_at=old.completed_at; else new.completed_at=clock_timestamp(); end if; end if; return new; end $$;
create trigger portal_onboarding_timestamp before insert or update on public.customer_portal_onboarding for each row execute function gh_private.portal_onboarding_timestamp();

-- 20261228093425 customer_portal_service_entitlements_v1
create table public.customer_portal_service_entitlements (
organization_id uuid not null,
company_id uuid not null,
service_code text not null check(service_code ~ '^[a-z][a-z0-9_]{1,63}$'),
status text not null default 'active' check(status in ('active','revoked')),
created_at timestamptz not null default now(),
revoked_at timestamptz,
primary key(organization_id,company_id,service_code),
foreign key(organization_id,company_id) references public.crm_companies(organization_id,id),
check((status='active' and revoked_at is null) or (status='revoked' and revoked_at is not null))
);
alter table public.customer_portal_service_entitlements enable row level security;
revoke all on public.customer_portal_service_entitlements from public,anon,authenticated;
grant select on public.customer_portal_service_entitlements to authenticated;
grant select,insert,update,delete on public.customer_portal_service_entitlements to service_role;
create policy portal_service_read on public.customer_portal_service_entitlements for select to authenticated using(status='active' and revoked_at is null and exists(select 1 from public.customer_portal_access a where a.organization_id=customer_portal_service_entitlements.organization_id and a.company_id=customer_portal_service_entitlements.company_id and a.user_id=(select auth.uid()) and a.status='active' and a.revoked_at is null));

-- 20261228093943 customer_portal_onboarding_skipped_at
alter table public.customer_portal_onboarding add column if not exists skipped_at timestamptz;

-- 20261228094020 customer_portal_onboarding_terminal_state_constraint
alter table public.customer_portal_onboarding add constraint onboarding_terminal_state_exclusive check (completed_at is null or skipped_at is null);
