-- Additive read-only projection of currently authorized, published client projects.
-- This is not a contract, billing, or consent decision. Keep separately from gh_active_accounts.
BEGIN;
CREATE FUNCTION gh_private.operational_accounts(p_org uuid, p_page integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'is_anonymous','false') <> 'false'
    OR NOT coalesce(gh_private.active_member(p_org),false)
    OR NOT (coalesce(gh_private.has_permission(p_org,'management.read'),false) OR coalesce(gh_private.has_permission(p_org,'accounts.read'),false)) THEN
  RAISE EXCEPTION 'Account read permission required' USING ERRCODE='42501';
 END IF;
 IF p_page IS NULL OR p_page NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'Invalid page' USING ERRCODE='22023'; END IF;
 WITH projects AS MATERIALIZED (
  SELECT p.company_id,p.id,p.service_code,p.title,p.published_at
  FROM public.customer_portal_projects p
  JOIN public.customer_portal_service_entitlements e ON (e.organization_id,e.company_id,e.service_code)=(p.organization_id,p.company_id,p.service_code)
  WHERE p.organization_id=p_org AND p.published_at <= now() AND e.status='active' AND e.revoked_at IS NULL
  AND EXISTS (SELECT 1 FROM public.customer_portal_access a WHERE a.organization_id=p_org AND a.company_id=p.company_id AND a.status='active' AND a.revoked_at IS NULL AND a.user_id IS NOT NULL)
 ), companies AS MATERIALIZED (
  SELECT c.id,c.name,c.business_id,c.assigned_to,c.next_action
  FROM public.crm_companies c WHERE c.organization_id=p_org AND EXISTS (SELECT 1 FROM projects p WHERE p.company_id=c.id)
  AND NOT EXISTS (SELECT 1 FROM public.commercial_contract_status s WHERE s.organization_id=p_org AND s.company_id=c.id AND s.status='active')
 ), paged AS (SELECT * FROM companies ORDER BY name,id LIMIT 25 OFFSET p_page::bigint*25)
 SELECT jsonb_build_object('count',(SELECT count(*) FROM companies),'rows',coalesce(jsonb_agg(jsonb_build_object(
 'id',c.id,'name',c.name,'business_id',c.business_id,'owner',pr.display_name,'next_action',nullif(btrim(c.next_action),''),
 'projects',(SELECT jsonb_agg(jsonb_build_object('id',p.id,'service_code',p.service_code,'title',p.title,'published_at',p.published_at) ORDER BY p.service_code,p.id) FROM projects p WHERE p.company_id=c.id)
 ) ORDER BY c.name,c.id),'[]'::jsonb)) INTO result
 FROM paged c LEFT JOIN public.memberships m ON (m.organization_id,m.profile_id)=(p_org,c.assigned_to) AND m.status='active' LEFT JOIN public.profiles pr ON pr.id=m.profile_id;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION gh_private.operational_accounts(uuid,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gh_private.operational_accounts(uuid,integer) TO authenticated;
CREATE FUNCTION public.gh_operational_accounts(p_org uuid,p_page integer DEFAULT 0) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT gh_private.operational_accounts(p_org,p_page) $$;
REVOKE ALL ON FUNCTION public.gh_operational_accounts(uuid,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.gh_operational_accounts(uuid,integer) TO authenticated;
COMMIT;
