-- Automatically schedule a review task after a real, authorized contact entry.
-- Never sends messages or grants contact permission; existing history guards remain.
begin;
alter table public.sales_tasks add column automation_key text check(automation_key is null or automation_key='contact_followup'),
 add column source_contact_id uuid references public.crm_contact_history(id),
 add constraint sales_tasks_automation_source_check check((automation_key is null)=(source_contact_id is null));
create unique index sales_tasks_one_open_followup_per_context on public.sales_tasks(organization_id,prospect_id) where automation_key='contact_followup' and status='open';
create unique index sales_tasks_one_followup_per_contact on public.sales_tasks(organization_id,source_contact_id) where source_contact_id is not null;

create function gh_private.schedule_contact_followup() returns trigger
language plpgsql security definer set search_path='' as $$
declare pid uuid;
begin
 -- Import and historical notes must never schedule work. Only an actual user
 -- with the verified permission and ownership can trigger an internal task.
 if new.kind not in ('contact','followup') or auth.uid() is null or new.actor_id is distinct from auth.uid()
   or not gh_private.has_permission(new.organization_id,'sales.update') then return new; end if;
 select p.id into pid from public.prospects p join public.crm_companies c on(c.organization_id,c.id)=(p.organization_id,p.company_id)
  where p.organization_id=new.organization_id and p.company_id=new.company_id and c.assigned_to=auth.uid()
  and c.status<>'ESTO' and not exists(select 1 from public.suppression_list s where(s.organization_id,s.company_id)=(c.organization_id,c.id));
 if not found then return new; end if;
 -- A follow-up is a review of the next agreed action, not authorization for an outbound call.
 -- First follow-up review is due at the same local time two calendar days later.
 insert into public.sales_tasks(organization_id,prospect_id,opportunity_id,assigned_to,title,due_at,automation_key,source_contact_id)
 values(new.organization_id,pid,new.opportunity_id,new.actor_id,'Tarkista seurannan lupa ja sovittu seuraava toimi',((new.occurred_at at time zone 'Europe/Helsinki')+interval '2 days') at time zone 'Europe/Helsinki','contact_followup',new.id)
 on conflict do nothing;
 return new;
end $$;
revoke all on function gh_private.schedule_contact_followup() from public,anon,authenticated,service_role;
create trigger zz_schedule_contact_followup after insert on public.crm_contact_history for each row execute function gh_private.schedule_contact_followup();

-- A subsequently confirmed suppression cancels open automated tasks only;
-- manual tasks, past contacts and completed history remain intact.
create function gh_private.cancel_suppressed_followups() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 update public.sales_tasks t set status='cancelled' from public.prospects p
  where (t.organization_id,t.prospect_id)=(p.organization_id,p.id) and p.organization_id=new.organization_id and p.company_id=new.company_id and t.automation_key='contact_followup' and t.status='open';
 return new;
end $$;
revoke all on function gh_private.cancel_suppressed_followups() from public,anon,authenticated,service_role;
create trigger zz_cancel_suppressed_followups after insert on public.suppression_list for each row execute function gh_private.cancel_suppressed_followups();
create function gh_private.prevent_suppressed_followup_reopen() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.automation_key='contact_followup' and new.status='open' and exists(
  select 1 from public.prospects p join public.crm_companies c on(c.organization_id,c.id)=(p.organization_id,p.company_id)
  where p.organization_id=new.organization_id and p.id=new.prospect_id and (c.status='ESTO' or exists(select 1 from public.suppression_list s where(s.organization_id,s.company_id)=(c.organization_id,c.id)))) then
  raise exception 'Suppressed automatic follow-up cannot reopen' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function gh_private.prevent_suppressed_followup_reopen() from public,anon,authenticated,service_role;
create trigger prevent_suppressed_followup_reopen before update on public.sales_tasks for each row execute function gh_private.prevent_suppressed_followup_reopen();
commit;
