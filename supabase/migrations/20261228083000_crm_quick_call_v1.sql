-- Additive candidate; no production data or automatic outbound calls.
begin;
alter table public.crm_contact_history
 add column call_request_id uuid,
 add column call_outcome text check(call_outcome in('not_reached','interested','not_interested','discovery_booked','call_later','do_not_contact')),
 add column call_contact_id uuid references public.crm_contacts(id),
 add column call_next_action text check(length(btrim(call_next_action)) between 1 and 500),
 add constraint crm_call_payload_complete check(
 (call_request_id is null and call_outcome is null and call_contact_id is null and call_next_action is null)
 or (call_request_id is not null and call_outcome is not null and call_next_action is not null and channel='phone'));
create unique index crm_call_request_unique on public.crm_contact_history(organization_id,actor_id,call_request_id) where call_request_id is not null;
create function public.gh_crm_quick_call(p_org uuid,p_company uuid,p_contact uuid,p_outcome text,p_next_action text,p_note text,p_request uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare c public.crm_companies%rowtype;h public.crm_contact_history%rowtype;eid uuid;label text;action_text text;
begin
 if auth.uid() is null or not coalesce(gh_private.has_permission(p_org,'sales.read'),false)
 or not coalesce(gh_private.has_permission(p_org,'sales.update'),false) then raise exception 'Call permission required' using errcode='42501';end if;
 if p_outcome is null or p_outcome not in('not_reached','interested','not_interested','discovery_booked','call_later','do_not_contact')
 or p_request is null or length(btrim(coalesce(p_note,'')))>500 then raise exception 'Invalid call payload' using errcode='23514';end if;
 action_text:=case when p_outcome='do_not_contact' then 'Ei yhteydenottoja – kontaktointikielto' else btrim(p_next_action) end;
 if action_text is null or length(action_text) not between 1 and 500 then raise exception 'Next action required' using errcode='23514';end if;
 select * into c from public.crm_companies where organization_id=p_org and id=p_company for update;
 if not found then raise exception 'Company not accessible' using errcode='42501';end if;
 if p_contact is not null and not exists(select 1 from public.crm_contacts where organization_id=p_org and company_id=p_company and id=p_contact) then
  raise exception 'Contact must belong to company' using errcode='42501';end if;
 select * into h from public.crm_contact_history where organization_id=p_org and actor_id=auth.uid() and call_request_id=p_request;
 if found then
  if (h.company_id,h.call_contact_id,h.call_outcome,h.call_next_action,h.note) is distinct from
     (p_company,p_contact,p_outcome,action_text,
      case p_outcome when 'not_reached' then 'Ei tavoitettu' when 'interested' then 'Kiinnostunut' when 'not_interested' then 'Ei kiinnostunut' when 'discovery_booked' then 'Kartoitus sovittu' when 'call_later' then 'Soita myöhemmin' else 'Kontaktointikielto' end || case when length(btrim(coalesce(p_note,'')))>0 then ': '||btrim(p_note) else '' end) then
    raise exception 'Request cannot be rebound' using errcode='23514';end if;
  return h.id;
 end if;
 -- Opt-outs may be recorded even after eligibility was lost. No outbound action is permitted then.
 if p_outcome<>'do_not_contact' and (c.assigned_to is distinct from auth.uid() or not coalesce(public.gh_crm_ready(p_org,p_company),false)) then
  raise exception 'Current own contactable company required' using errcode='42501';end if;
 label:=case p_outcome when 'not_reached' then 'Ei tavoitettu' when 'interested' then 'Kiinnostunut' when 'not_interested' then 'Ei kiinnostunut' when 'discovery_booked' then 'Kartoitus sovittu' when 'call_later' then 'Soita myöhemmin' else 'Kontaktointikielto' end;
 -- Reuse history/suppression/follow-up triggers, not a competing event register.
 insert into public.crm_contact_history(organization_id,company_id,actor_id,kind,channel,note,call_request_id,call_outcome,call_contact_id,call_next_action)
 values(p_org,p_company,auth.uid(),case when p_outcome='do_not_contact' then 'opt_out' else 'contact' end,'phone',label||case when length(btrim(coalesce(p_note,'')))>0 then ': '||btrim(p_note) else '' end,p_request,p_outcome,p_contact,action_text) returning id into eid;
 update public.crm_companies set next_action=action_text where organization_id=p_org and id=p_company;
 return eid;
end $$;
revoke all on function public.gh_crm_quick_call(uuid,uuid,uuid,text,text,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.gh_crm_quick_call(uuid,uuid,uuid,text,text,text,uuid) to authenticated;
commit;
