-- GH_MASTER_DATA_DATABASE_ENFORCEMENT_V1
-- Candidate only. No prices, production data or approval identities are seeded.
begin;

-- Serialize backfill against commercial release/offer writes. The existing
-- released versions and historical documents are never updated or deleted.
lock table public.commercial_catalog_releases, public.commercial_offers in share row exclusive mode;

create table gh_private.commercial_active_catalogs (
 organization_id uuid not null,
 code text not null,
 catalog_id uuid not null,
 catalog_version integer not null check(catalog_version>0),
 primary key(organization_id,code),
 foreign key(organization_id,catalog_id) references public.commercial_catalog_releases(organization_id,catalog_id),
 foreign key(organization_id,code,catalog_version) references public.commercial_catalog_versions(organization_id,code,version)
);
alter table gh_private.commercial_active_catalogs enable row level security;
revoke all on gh_private.commercial_active_catalogs from public,anon,authenticated,service_role;

-- The existing canonical Growth Pilot catalog supports a three-month bundle
-- or a distinct, explicitly approved monthly unit. Drafts are versioned.
-- Release fails on aliases, zero price, wrong unit, or multiple products.
-- Price and tax are explicitly supplied and approved in the existing catalog;
-- this migration does not introduce a competing hard-coded commercial price.
create function gh_private.commercial_validate_release(p_org uuid,p_catalog uuid) returns void
language plpgsql security invoker set search_path='' as $$
declare cat public.commercial_catalog_versions%rowtype;
begin
 select * into cat from public.commercial_catalog_versions
 where organization_id=p_org and id=p_catalog;
 if not found then raise exception 'Catalog not accessible' using errcode='42501';end if;
 if not exists(select 1 from public.commercial_products where organization_id=p_org and catalog_id=p_catalog) then
  raise exception 'Catalog product required' using errcode='23514';
 end if;
 if regexp_replace(lower(cat.code),'[^a-z0-9]','','g') like 'growthpilot%'
 or exists(select 1 from public.commercial_products p
  where p.organization_id=p_org and p.catalog_id=p_catalog and
   (regexp_replace(lower(p.code),'[^a-z0-9]','','g') like 'growthpilot%'
    or regexp_replace(lower(p.name),'[^a-z0-9]','','g') like 'growthpilot%')) then
  if cat.code<>'GROWTH_PILOT'
    or (select count(*) from public.commercial_products p where p.organization_id=p_org and p.catalog_id=p_catalog)<>1
    or not exists(select 1 from public.commercial_products p
      where p.organization_id=p_org and p.catalog_id=p_catalog and p.net_unit_cents>0
       and ((p.code='GROWTH_PILOT_3KK' and lower(btrim(p.unit))='3 kk pilotti')
         or (p.code='GROWTH_PILOT_MONTHLY' and lower(btrim(p.unit)) in ('kk','month')))) then
   raise exception 'Invalid Growth Pilot catalog or billing product' using errcode='23514';
  end if;
 end if;
end $$;
revoke all on function gh_private.commercial_validate_release(uuid,uuid) from public,anon,authenticated,service_role;

-- Only previously approved releases may be backfilled; highest version wins
-- per existing catalog code. Fail closed if its content is not valid.
-- Older releases remain immutable and continue to support historical offers.
do $$
declare cat record;
begin
 for cat in
  select distinct on (v.organization_id,v.code) v.organization_id,v.code,v.id,v.version
  from public.commercial_catalog_versions v join public.commercial_catalog_releases r
   on (r.organization_id,r.catalog_id)=(v.organization_id,v.id)
  order by v.organization_id,v.code,v.version desc
 loop
  perform gh_private.commercial_validate_release(cat.organization_id,cat.id);
  insert into gh_private.commercial_active_catalogs(organization_id,code,catalog_id,catalog_version)
  values(cat.organization_id,cat.code,cat.id,cat.version);
 end loop;
end $$;

-- Existing authenticated, permission-checked RPC, with unchanged signature.
-- The approval and active pointer are now committed (or rolled back) together.
-- The unique row + monotonic conditional update serialize simultaneous approvals.
create or replace function public.gh_commercial_release(p_org uuid,p_catalog uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare cat public.commercial_catalog_versions%rowtype;
begin
 perform gh_private.commercial_require(p_org,'management.write');
 select * into cat from public.commercial_catalog_versions where organization_id=p_org and id=p_catalog for update;
 if not found then raise exception 'Not accessible' using errcode='42501';end if;
 perform gh_private.commercial_validate_release(p_org,p_catalog);
 insert into public.commercial_catalog_releases(organization_id,catalog_id)
 values(p_org,p_catalog) on conflict do nothing;
 insert into gh_private.commercial_active_catalogs as a(organization_id,code,catalog_id,catalog_version)
 values(p_org,cat.code,cat.id,cat.version)
 on conflict (organization_id,code) do update
 set catalog_id=excluded.catalog_id,catalog_version=excluded.catalog_version
 where a.catalog_version<excluded.catalog_version or a.catalog_id=excluded.catalog_id;
 if not found then raise exception 'Superseded catalog cannot be activated' using errcode='23514';end if;
 return p_catalog;
end $$;

create or replace function public.gh_commercial_offer(p_org uuid,p_opportunity uuid,p_catalog uuid,p_title text,p_lines jsonb,p_previous uuid,p_request uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare oid uuid;opp public.sales_opportunities%rowtype;c public.crm_companies%rowtype;cat public.commercial_catalog_versions%rowtype;
 item jsonb;product public.commercial_products%rowtype;qty integer;line_net bigint;line_tax bigint;net bigint:=0;tax bigint:=0;lines jsonb:='[]';ver integer;prior public.commercial_offers%rowtype;
begin
 perform gh_private.commercial_require(p_org,'sales.create');
 -- Opportunity lock serializes versioning, approval and contract conversion.
 select * into opp from public.sales_opportunities where organization_id=p_org and id=p_opportunity for update;
 if not found or opp.assigned_to is distinct from auth.uid() then raise exception 'Own opportunity required' using errcode='42501';end if;
 select * into c from public.crm_companies where organization_id=p_org and id=opp.company_id for update;
 if not coalesce(public.gh_crm_ready(p_org,c.id),false) or c.assigned_to is distinct from auth.uid() or length(btrim(opp.next_action))=0 or not exists(select 1 from public.sales_pipeline_stages where organization_id=p_org and id=opp.stage_id and active and outcome='open') then raise exception 'Current eligible opportunity required' using errcode='23514';end if;
 select id into oid from public.commercial_offers where organization_id=p_org and request_id=p_request and opportunity_id=p_opportunity and created_by=auth.uid();
 if found then return oid;end if;
 if exists(select 1 from public.commercial_contract_drafts d join public.commercial_offers o on(o.organization_id,o.id)=(d.organization_id,d.offer_id) where o.organization_id=p_org and o.opportunity_id=p_opportunity) then raise exception 'Contract already created' using errcode='23514';end if;
 select coalesce(max(version),0)+1 into ver from public.commercial_offers where organization_id=p_org and opportunity_id=p_opportunity;
 if ver=1 and p_previous is not null then raise exception 'Unexpected previous version' using errcode='23514';end if;
 if ver>1 then
  select * into prior from public.commercial_offers where organization_id=p_org and id=p_previous;
  if not found or prior.opportunity_id<>p_opportunity or prior.version<>ver-1 then raise exception 'Latest previous version required' using errcode='23514';end if;
 end if;
 select v.* into cat from public.commercial_catalog_versions v join public.commercial_catalog_releases r on(r.organization_id,r.catalog_id)=(v.organization_id,v.id) where v.organization_id=p_org and v.id=p_catalog;
 if not found then raise exception 'Released catalog required' using errcode='23514';end if;
 -- Shared row lock orders an accepted offer before or after a concurrent
 -- activation. Historical releases remain referenced by historical offers.
 perform 1 from gh_private.commercial_active_catalogs a
 where a.organization_id=p_org and a.code=cat.code and a.catalog_id=cat.id
 for share;
 if not found then raise exception 'Active catalog required' using errcode='23514';end if;
 if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) not between 1 and 50 or octet_length(p_lines::text)>20000 then raise exception 'Invalid lines' using errcode='23514';end if;
 for item in select value from jsonb_array_elements(p_lines) loop
  if coalesce(item->>'quantity','') !~ '^[0-9]{1,4}$' then raise exception 'Integer quantity required' using errcode='23514';end if;
  qty:=(item->>'quantity')::integer;
  if qty not between 1 and 9999 then raise exception 'Invalid quantity' using errcode='23514';end if;
  select * into product from public.commercial_products where organization_id=p_org and catalog_id=p_catalog and id=(item->>'product_id')::uuid;
  if not found then raise exception 'Catalog product required' using errcode='23514';end if;
  if cat.code='GROWTH_PILOT' and
   (jsonb_array_length(p_lines)<>1 or
    not ((product.code='GROWTH_PILOT_3KK' and lower(btrim(product.unit))='3 kk pilotti' and qty>=1)
      or (product.code='GROWTH_PILOT_MONTHLY' and lower(btrim(product.unit)) in ('kk','month') and qty>=3))) then
   raise exception 'Growth Pilot requires a single line of at least three months' using errcode='23514';
  end if;
  line_net:=product.net_unit_cents*qty;
  -- Explicit version-1 policy: per-line nonnegative half-up tax rounding in cents.
  line_tax:=(line_net*product.tax_basis_points+5000)/10000;
  net:=net+line_net;tax:=tax+line_tax;
  lines:=lines||jsonb_build_array(jsonb_build_object('product_id',product.id,'code',product.code,'name',product.name,'description',product.description,'unit',product.unit,'quantity',qty,'net_unit_cents',product.net_unit_cents,'tax_basis_points',product.tax_basis_points,'net_cents',line_net,'tax_cents',line_tax));
 end loop;
 insert into public.commercial_offers(organization_id,company_id,opportunity_id,catalog_id,version,previous_id,title,snapshot,net_cents,tax_cents,total_cents,request_id)
 values(p_org,c.id,opp.id,cat.id,ver,p_previous,p_title,jsonb_build_object('schema_version',1,'currency','EUR','rounding','line_half_up_v1','company_id',c.id,'company_revision',c.approval_revision,'business_id',c.business_id,'company_name',c.name,'catalog_code',cat.code,'catalog_version',cat.version,'terms',cat.terms,'lines',lines,'net_cents',net,'tax_cents',tax,'total_cents',net+tax),net,tax,net+tax,p_request) returning id into oid;
 return oid;
end $$;

-- Preserve existing RPC grants explicitly, never grant private helpers or
-- the active pointer to clients. No authorization bypass or new public RPC.
revoke all on function public.gh_commercial_release(uuid,uuid),public.gh_commercial_offer(uuid,uuid,uuid,text,jsonb,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.gh_commercial_release(uuid,uuid),public.gh_commercial_offer(uuid,uuid,uuid,text,jsonb,uuid,uuid) to authenticated;
commit;
