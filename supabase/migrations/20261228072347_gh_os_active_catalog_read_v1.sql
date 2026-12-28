-- The active pointer is canonical. Expose only approved catalog IDs/version to
-- current tenant sales readers, not the underlying private table or any secrets.
begin;
create function gh_private.commercial_active_catalog_ids(p_org uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('catalog_id',a.catalog_id,'code',a.code,'version',a.catalog_version) order by a.code),'[]'::jsonb)
 from gh_private.commercial_active_catalogs a
 where auth.uid() is not null and gh_private.has_permission(p_org,'sales.read') and a.organization_id=p_org;
$$;
revoke all on function gh_private.commercial_active_catalog_ids(uuid) from public,anon,authenticated,service_role;
grant execute on function gh_private.commercial_active_catalog_ids(uuid) to authenticated;
create function public.gh_commercial_active_catalog_ids(p_org uuid) returns jsonb
language sql stable security invoker set search_path='' as $$ select gh_private.commercial_active_catalog_ids(p_org) $$;
revoke all on function public.gh_commercial_active_catalog_ids(uuid) from public,anon,authenticated,service_role;
grant execute on function public.gh_commercial_active_catalog_ids(uuid) to authenticated;
commit;
