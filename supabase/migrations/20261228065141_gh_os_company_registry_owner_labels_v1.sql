-- Read-only projection of names of *assigned* company owners. No profile policy
-- is broadened, no CRM record is updated, and no contact permission is granted.
begin;
create function gh_private.crm_company_owner_labels(p_org uuid, p_company_ids uuid[])
returns jsonb
language sql stable security definer set search_path = '' as $$
 select coalesce(jsonb_agg(jsonb_build_object('company_id', c.id, 'display_name', p.display_name) order by c.id), '[]'::jsonb)
 from public.crm_companies c
 join public.memberships m on (m.organization_id,m.profile_id)=(c.organization_id,c.assigned_to)
 join public.profiles p on p.id=m.profile_id
 where auth.uid() is not null
   and gh_private.has_permission(p_org,'sales.read')
   and c.organization_id=p_org
   and cardinality(p_company_ids) between 1 and 50
   and c.id=any(p_company_ids);
$$;
revoke all on function gh_private.crm_company_owner_labels(uuid,uuid[]) from public,anon,authenticated,service_role;
grant execute on function gh_private.crm_company_owner_labels(uuid,uuid[]) to authenticated;
create function public.gh_crm_company_owner_labels(p_org uuid, p_company_ids uuid[])
returns jsonb
language sql stable security invoker set search_path = '' as $$
 select gh_private.crm_company_owner_labels(p_org,p_company_ids);
$$;
revoke all on function public.gh_crm_company_owner_labels(uuid,uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.gh_crm_company_owner_labels(uuid,uuid[]) to authenticated;
-- Opportunity assignment may differ from company ownership on historical deals.
create function gh_private.crm_opportunity_owner_labels(p_org uuid, p_opportunity_ids uuid[])
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('opportunity_id',o.id,'display_name',p.display_name) order by o.id),'[]'::jsonb)
 from public.sales_opportunities o join public.memberships m on(m.organization_id,m.profile_id)=(o.organization_id,o.assigned_to)
 join public.profiles p on p.id=m.profile_id
 where auth.uid() is not null and gh_private.has_permission(p_org,'sales.read') and o.organization_id=p_org
 and cardinality(p_opportunity_ids) between 1 and 200 and o.id=any(p_opportunity_ids);
$$;
revoke all on function gh_private.crm_opportunity_owner_labels(uuid,uuid[]) from public,anon,authenticated,service_role;
grant execute on function gh_private.crm_opportunity_owner_labels(uuid,uuid[]) to authenticated;
create function public.gh_crm_opportunity_owner_labels(p_org uuid,p_opportunity_ids uuid[])
returns jsonb language sql stable security invoker set search_path='' as $$ select gh_private.crm_opportunity_owner_labels(p_org,p_opportunity_ids) $$;
revoke all on function public.gh_crm_opportunity_owner_labels(uuid,uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.gh_crm_opportunity_owner_labels(uuid,uuid[]) to authenticated;
commit;
