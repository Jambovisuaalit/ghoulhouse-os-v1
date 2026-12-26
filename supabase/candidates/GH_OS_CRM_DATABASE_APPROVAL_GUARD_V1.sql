-- Candidate only: validate import compatibility and RLS before migration.
create or replace function gh_private.crm_approval_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'OK' and not coalesce(gh_private.has_permission(new.organization_id, 'management.write'), false) then
      raise exception 'Management approval required' using errcode = '42501';
    end if;
  elsif new.status is distinct from old.status or new.status_evidence is distinct from old.status_evidence then
    if new.status <> 'ESTO' and not coalesce(gh_private.has_permission(new.organization_id, 'management.write'), false) then
      raise exception 'Management approval required' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function gh_private.crm_approval_guard() from public, anon, authenticated;
create trigger crm_approval_guard before insert or update on public.crm_companies
for each row execute function gh_private.crm_approval_guard();
