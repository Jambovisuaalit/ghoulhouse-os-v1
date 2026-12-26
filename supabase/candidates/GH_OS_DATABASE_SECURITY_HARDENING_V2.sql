-- Forward-only candidate. Generate migration timestamp with Supabase CLI before promotion.
begin;
alter table public.memberships alter column status set default 'suspended';
create table gh_private.system_audit_logs (
 id uuid primary key default gen_random_uuid(),
 event text not null,
 actor_db_role text not null default session_user,
 occurred_at timestamptz not null default clock_timestamp()
);
alter table gh_private.system_audit_logs enable row level security;
revoke all on gh_private.system_audit_logs from public, anon, authenticated, service_role;
create function gh_private.reject_audit_mutation() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
 raise exception 'Audit history is append-only' using errcode = '42501';
end;
$$;
revoke all on function gh_private.reject_audit_mutation() from public, anon, authenticated, service_role;
create trigger audit_logs_immutable before update or delete or truncate on public.audit_logs
 for each statement execute function gh_private.reject_audit_mutation();
create trigger system_audit_immutable before update or delete or truncate on gh_private.system_audit_logs
 for each statement execute function gh_private.reject_audit_mutation();
create function gh_private.audit_catalog_change() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
 insert into gh_private.system_audit_logs(event) values (tg_table_name || '.' || lower(tg_op));
 return null;
end;
$$;
revoke all on function gh_private.audit_catalog_change() from public, anon, authenticated, service_role;
create trigger audit_roles_catalog after insert or update or delete or truncate on public.roles
 for each statement execute function gh_private.audit_catalog_change();
create trigger audit_permissions_catalog after insert or update or delete or truncate on public.permissions
 for each statement execute function gh_private.audit_catalog_change();
create trigger audit_role_permissions_catalog after insert or update or delete or truncate on public.role_permissions
 for each statement execute function gh_private.audit_catalog_change();

-- Operator-only, invoker rights. No API role receives EXECUTE.
-- Existing membership is never reactivated or assigned additional roles by provisioning.
create function gh_private.provision_member(p_org uuid,p_user uuid,p_name text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
 perform 1 from public.organizations where id=p_org and active for update;
 if not found then raise exception 'Active organization required'; end if;
 insert into public.profiles(id,display_name) values(p_user,p_name) on conflict(id) do nothing;
 insert into public.memberships(organization_id,profile_id,status) values(p_org,p_user,'suspended')
 on conflict(organization_id,profile_id) do nothing;
end;
$$;
-- Explicit operator approval and role selection; no API role can invoke.
create function gh_private.activate_member(p_org uuid,p_user uuid,p_role text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
 perform 1 from public.organizations where id=p_org and active for update;
 if not found then raise exception 'Active organization required'; end if;
 perform 1 from public.memberships where organization_id=p_org and profile_id=p_user and status='suspended' for update;
 if not found then raise exception 'Suspended membership required'; end if;
 if exists(select 1 from public.membership_roles where organization_id=p_org and profile_id=p_user) then
  raise exception 'Review and revoke previous roles before activation';
 end if;
 insert into public.membership_roles(organization_id,profile_id,role_code) values(p_org,p_user,p_role);
 update public.memberships set status='active' where organization_id=p_org and profile_id=p_user;
end;
$$;
revoke all on function gh_private.activate_member(uuid,uuid,text) from public, anon, authenticated, service_role;
create function gh_private.suspend_member(p_org uuid,p_user uuid)
returns void language plpgsql security invoker set search_path = '' as $$
begin
 update public.memberships set status='suspended'
 where organization_id=p_org and profile_id=p_user and status='active';
end;
$$;
create function gh_private.revoke_member_role(p_org uuid,p_user uuid,p_role text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
 delete from public.membership_roles where organization_id=p_org and profile_id=p_user and role_code=p_role;
end;
$$;
revoke all on function gh_private.provision_member(uuid,uuid,text), gh_private.suspend_member(uuid,uuid), gh_private.revoke_member_role(uuid,uuid,text) from public, anon, authenticated, service_role;
commit;
