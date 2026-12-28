-- Run only against an isolated database after applying candidate.
begin;
do $$
declare f text; r text;
begin
 foreach f in array array['gh_private.activate_member(uuid,uuid,text)','gh_private.provision_member(uuid,uuid,text)','gh_private.suspend_member(uuid,uuid)','gh_private.revoke_member_role(uuid,uuid,text)'] loop
  foreach r in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(r,f,'EXECUTE') then raise exception 'Unexpected execute: % %',r,f; end if;
  end loop;
 end loop;
 if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='gh_private' and c.relname='system_audit_logs' and c.relrowsecurity) then raise exception 'Missing system audit RLS'; end if;
 if not exists(select 1 from pg_trigger where tgrelid='public.audit_logs'::regclass and tgname='audit_logs_immutable' and tgenabled='O') then raise exception 'Missing audit guard'; end if;
end $$;
rollback;
