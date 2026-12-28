-- Read-only account projection. No duplicate customer entity or write privileges.
begin;
create function gh_private.active_accounts(p_org uuid,p_page integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not (gh_private.has_permission(p_org,'accounts.read') or gh_private.has_permission(p_org,'management.read')) then
  raise exception 'Account read permission required' using errcode='42501';end if;
 if p_page is null or p_page not between 0 and 100000 then raise exception 'Invalid page' using errcode='22023';end if;
 with active_contracts as materialized (
  select d.id,d.company_id,d.snapshot,s.changed_at
  from public.commercial_contract_status s
  join public.commercial_contract_drafts d on (d.organization_id,d.id)=(s.organization_id,s.id)
  where s.organization_id=p_org and s.status='active'
 ), customers as materialized (
  select c.id,c.name,c.business_id,c.assigned_to,c.next_action
  from public.crm_companies c where c.organization_id=p_org
  and exists(select 1 from active_contracts d where d.company_id=c.id)
 ), paged as (
  select * from customers order by name,id limit 25 offset (p_page::bigint*25)
 )
 select jsonb_build_object('count',(select count(*) from customers),'rows',coalesce(jsonb_agg(
 jsonb_build_object('id',c.id,'name',c.name,'business_id',c.business_id,'owner',p.display_name,
 'owner_assigned',c.assigned_to is not null,'crm_next_action',nullif(btrim(c.next_action),''),
 'contracts',(select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'activated_recorded_at',d.changed_at,
 'services',(select coalesce(jsonb_agg(jsonb_build_object('name',l->>'name','description',l->>'description','unit',l->>'unit','quantity',l->'quantity') order by ord),'[]'::jsonb) from jsonb_array_elements(d.snapshot->'lines') with ordinality as x(l,ord))) order by d.changed_at,d.id),'[]'::jsonb) from active_contracts d where d.company_id=c.id),
 'task_count',(select count(*) from public.sales_tasks t join public.prospects pr on(pr.organization_id,pr.id)=(t.organization_id,t.prospect_id) where t.organization_id=p_org and pr.company_id=c.id and t.status='open'),
 'tasks',(select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'due_at',t.due_at,'owner',t.owner) order by t.due_at nulls last,t.id),'[]'::jsonb)
 from (select t.id,t.title,t.due_at,tp.display_name as owner from public.sales_tasks t
 join public.prospects pr on(pr.organization_id,pr.id)=(t.organization_id,t.prospect_id)
 left join public.memberships tm on(tm.organization_id,tm.profile_id)=(t.organization_id,t.assigned_to) and tm.status='active'
 left join public.profiles tp on tp.id=tm.profile_id
 where t.organization_id=p_org and pr.company_id=c.id and t.status='open' order by t.due_at nulls last,t.id limit 20) t)
 ) order by c.name,c.id),'[]'::jsonb)) into result
 from paged c left join public.memberships m on(m.organization_id,m.profile_id)=(p_org,c.assigned_to) and m.status='active'
 left join public.profiles p on p.id=m.profile_id;
 return result;
end $$;
revoke all on function gh_private.active_accounts(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function gh_private.active_accounts(uuid,integer) to authenticated;
create function public.gh_active_accounts(p_org uuid,p_page integer default 0) returns jsonb
language sql stable security invoker set search_path='' as $$ select gh_private.active_accounts(p_org,p_page) $$;
revoke all on function public.gh_active_accounts(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.gh_active_accounts(uuid,integer) to authenticated;
commit;
