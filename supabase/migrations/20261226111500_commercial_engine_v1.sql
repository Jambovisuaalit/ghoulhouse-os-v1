-- Additive candidate, NOT approved for remote execution. No seeded prices or terms.
begin;
create table public.commercial_catalog_versions (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id),
 code text not null check(length(btrim(code)) between 1 and 80),
 version integer not null check(version>0),
 terms text not null check(length(btrim(terms)) between 1 and 8000),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default clock_timestamp(),
 unique(organization_id,id),unique(organization_id,code,version),
 foreign key(organization_id,created_by) references public.memberships(organization_id,profile_id)
);
create table public.commercial_products (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,catalog_id uuid not null,
 code text not null check(length(btrim(code)) between 1 and 80),
 name text not null check(length(btrim(name)) between 1 and 200),
 description text not null check(length(description)<=2000),
 unit text not null check(length(btrim(unit)) between 1 and 80),
 net_unit_cents bigint not null check(net_unit_cents between 0 and 1000000000),
 tax_basis_points integer not null check(tax_basis_points between 0 and 10000),
 unique(organization_id,id),unique(organization_id,catalog_id,code),
 foreign key(organization_id,catalog_id) references public.commercial_catalog_versions(organization_id,id)
);
create table public.commercial_catalog_releases (
 organization_id uuid not null,catalog_id uuid not null,approved_by uuid not null default auth.uid(),
 approved_at timestamptz not null default clock_timestamp(),
 primary key(organization_id,catalog_id),
 foreign key(organization_id,catalog_id) references public.commercial_catalog_versions(organization_id,id),
 foreign key(organization_id,approved_by) references public.memberships(organization_id,profile_id)
);
create table public.commercial_offers (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,company_id uuid not null,opportunity_id uuid not null,
 catalog_id uuid not null,version integer not null check(version>0),previous_id uuid,
 title text not null check(length(btrim(title)) between 1 and 200),
 snapshot jsonb not null,net_cents bigint not null,tax_cents bigint not null,total_cents bigint not null,
 created_by uuid not null default auth.uid(),created_at timestamptz not null default clock_timestamp(),
 request_id uuid not null,
 unique(organization_id,id),unique(organization_id,opportunity_id,version),unique(organization_id,request_id),
 foreign key(organization_id,company_id) references public.crm_companies(organization_id,id),
 foreign key(organization_id,company_id,opportunity_id) references public.sales_opportunities(organization_id,company_id,id),
 foreign key(organization_id,catalog_id) references public.commercial_catalog_releases(organization_id,catalog_id),
 foreign key(organization_id,previous_id) references public.commercial_offers(organization_id,id),
 foreign key(organization_id,created_by) references public.memberships(organization_id,profile_id)
);
create table public.commercial_offer_approvals (
 organization_id uuid not null,offer_id uuid not null,approved_by uuid not null default auth.uid(),
 reason text not null check(length(btrim(reason)) between 1 and 1000),
 approved_at timestamptz not null default clock_timestamp(),primary key(organization_id,offer_id),
 foreign key(organization_id,offer_id) references public.commercial_offers(organization_id,id),
 foreign key(organization_id,approved_by) references public.memberships(organization_id,profile_id)
);
create table public.commercial_contract_drafts (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,offer_id uuid not null,
 company_id uuid not null,snapshot jsonb not null,
 created_by uuid not null default auth.uid(),created_at timestamptz not null default clock_timestamp(),
 unique(organization_id,id),unique(organization_id,offer_id),
 foreign key(organization_id,offer_id) references public.commercial_offer_approvals(organization_id,offer_id),
 foreign key(organization_id,company_id) references public.crm_companies(organization_id,id),
 foreign key(organization_id,created_by) references public.memberships(organization_id,profile_id)
);
create index commercial_products_catalog_idx on public.commercial_products(organization_id,catalog_id);
create index commercial_offers_company_idx on public.commercial_offers(organization_id,company_id,created_at desc);
create index commercial_contracts_company_idx on public.commercial_contract_drafts(organization_id,company_id);

-- Clients can SELECT through RLS. All state-changing writes go through narrow RPCs.
do $$ declare t text;begin
 foreach t in array array['commercial_catalog_versions','commercial_products','commercial_catalog_releases','commercial_offers','commercial_offer_approvals','commercial_contract_drafts'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy commercial_read on public.%I for select to authenticated using(gh_private.has_permission(organization_id,''sales.read''))',t);
 end loop;
end $$;

create function gh_private.commercial_require(p_org uuid,p_permission text) returns void
language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(gh_private.has_permission(p_org,'sales.read'),false)
  or not coalesce(gh_private.has_permission(p_org,p_permission),false) then
  raise exception 'Access denied' using errcode='42501';
 end if;
end $$;
revoke all on function gh_private.commercial_require(uuid,text) from public,anon,authenticated,service_role;

-- Product catalog and price list share one immutable release version. Updating a
-- product/price requires a NEW catalog version. No guessed tax or billing policy.
create function public.gh_commercial_catalog(p_org uuid,p_code text,p_version integer,p_terms text,p_products jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare cid uuid;item jsonb;
begin
 perform gh_private.commercial_require(p_org,'management.write');
 if jsonb_typeof(p_products) is distinct from 'array' or jsonb_array_length(p_products) not between 1 and 50 or octet_length(p_products::text)>100000 then raise exception 'Invalid products' using errcode='23514';end if;
 insert into public.commercial_catalog_versions(organization_id,code,version,terms) values(p_org,p_code,p_version,p_terms) returning id into cid;
 for item in select value from jsonb_array_elements(p_products) loop
  if (item->>'net_unit_cents') !~ '^[0-9]{1,10}$' or (item->>'tax_basis_points') !~ '^[0-9]{1,5}$' then raise exception 'Explicit integer price and tax required' using errcode='23514';end if;
  insert into public.commercial_products(organization_id,catalog_id,code,name,description,unit,net_unit_cents,tax_basis_points)
  values(p_org,cid,item->>'code',item->>'name',coalesce(item->>'description',''),item->>'unit',(item->>'net_unit_cents')::bigint,(item->>'tax_basis_points')::integer);
 end loop;
 return cid;
end $$;
create function public.gh_commercial_release(p_org uuid,p_catalog uuid) returns uuid
language plpgsql security definer set search_path='' as $$
begin
 perform gh_private.commercial_require(p_org,'management.write');
 perform 1 from public.commercial_catalog_versions where organization_id=p_org and id=p_catalog for update;
 if not found then raise exception 'Not accessible' using errcode='42501';end if;
 insert into public.commercial_catalog_releases(organization_id,catalog_id) values(p_org,p_catalog) on conflict do nothing;
 return p_catalog;
end $$;

create function public.gh_commercial_offer(p_org uuid,p_opportunity uuid,p_catalog uuid,p_title text,p_lines jsonb,p_previous uuid,p_request uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare oid uuid;opp public.sales_opportunities%rowtype;c public.crm_companies%rowtype;cat public.commercial_catalog_versions%rowtype;
 item jsonb;product public.commercial_products%rowtype;qty integer;line_net bigint;line_tax bigint;net bigint:=0;tax bigint:=0;lines jsonb:='[]';ver integer;prior public.commercial_offers%rowtype;
begin
 perform gh_private.commercial_require(p_org,'sales.create');
 -- Opportunity lock serializes versioning, approval and contract conversion.
 select * into opp from public.sales_opportunities where organization_id=p_org and id=p_opportunity for update;
 if not found or opp.assigned_to<>auth.uid() then raise exception 'Own opportunity required' using errcode='42501';end if;
 select * into c from public.crm_companies where organization_id=p_org and id=opp.company_id for update;
 if not public.gh_crm_ready(p_org,c.id) or c.assigned_to<>auth.uid() or length(btrim(opp.next_action))=0 or not exists(select 1 from public.sales_pipeline_stages where organization_id=p_org and id=opp.stage_id and active and outcome='open') then raise exception 'Current eligible opportunity required' using errcode='23514';end if;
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
 if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) not between 1 and 50 or octet_length(p_lines::text)>20000 then raise exception 'Invalid lines' using errcode='23514';end if;
 for item in select value from jsonb_array_elements(p_lines) loop
  if (item->>'quantity') !~ '^[0-9]{1,4}$' then raise exception 'Integer quantity required' using errcode='23514';end if;
  qty:=(item->>'quantity')::integer;
  if qty not between 1 and 9999 then raise exception 'Invalid quantity' using errcode='23514';end if;
  select * into product from public.commercial_products where organization_id=p_org and catalog_id=p_catalog and id=(item->>'product_id')::uuid;
  if not found then raise exception 'Catalog product required' using errcode='23514';end if;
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

create function public.gh_commercial_approve(p_org uuid,p_offer uuid,p_reason text) returns uuid
language plpgsql security definer set search_path='' as $$
declare offer public.commercial_offers%rowtype;
begin
 perform gh_private.commercial_require(p_org,'management.write');
 select * into offer from public.commercial_offers where organization_id=p_org and id=p_offer;
 if not found then raise exception 'Not accessible' using errcode='42501';end if;
 perform 1 from public.sales_opportunities where organization_id=p_org and id=offer.opportunity_id for update;
 perform 1 from public.crm_companies where organization_id=p_org and id=offer.company_id for update;
 if offer.created_by=auth.uid() then raise exception 'Independent internal approval required' using errcode='42501';end if;
 if not public.gh_crm_ready(p_org,offer.company_id) or not exists(select 1 from public.crm_companies c join public.sales_opportunities o on(o.organization_id,o.company_id)=(c.organization_id,c.id) join public.sales_pipeline_stages st on(st.organization_id,st.id)=(o.organization_id,o.stage_id) where c.organization_id=p_org and c.id=offer.company_id and o.id=offer.opportunity_id and o.assigned_to=offer.created_by and c.assigned_to=offer.created_by and c.approval_revision=(offer.snapshot->>'company_revision')::bigint and length(btrim(o.next_action))>0 and st.active and st.outcome='open') or exists(select 1 from public.commercial_offers where organization_id=p_org and opportunity_id=offer.opportunity_id and version>offer.version) then raise exception 'Current eligible offer required' using errcode='23514';end if;
 insert into public.commercial_offer_approvals(organization_id,offer_id,reason) values(p_org,p_offer,p_reason) on conflict do nothing;
 return p_offer;
end $$;

create function public.gh_commercial_contract(p_org uuid,p_offer uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare offer public.commercial_offers%rowtype;cid uuid;
begin
 perform gh_private.commercial_require(p_org,'management.write');
 select * into offer from public.commercial_offers where organization_id=p_org and id=p_offer;
 if not found then raise exception 'Not accessible' using errcode='42501';end if;
 perform 1 from public.sales_opportunities where organization_id=p_org and id=offer.opportunity_id for update;
 perform 1 from public.crm_companies where organization_id=p_org and id=offer.company_id for update;
 if not exists(select 1 from public.commercial_offer_approvals where organization_id=p_org and offer_id=p_offer) or not public.gh_crm_ready(p_org,offer.company_id) or not exists(select 1 from public.crm_companies c join public.sales_opportunities o on(o.organization_id,o.company_id)=(c.organization_id,c.id) join public.sales_pipeline_stages st on(st.organization_id,st.id)=(o.organization_id,o.stage_id) where c.organization_id=p_org and c.id=offer.company_id and o.id=offer.opportunity_id and o.assigned_to=offer.created_by and c.assigned_to=offer.created_by and c.approval_revision=(offer.snapshot->>'company_revision')::bigint and length(btrim(o.next_action))>0 and st.active and st.outcome='open') or exists(select 1 from public.commercial_offers where organization_id=p_org and opportunity_id=offer.opportunity_id and version>offer.version) then raise exception 'Current approved eligible offer required' using errcode='23514';end if;
 select id into cid from public.commercial_contract_drafts where organization_id=p_org and offer_id=p_offer;
 if found then return cid;end if;
 insert into public.commercial_contract_drafts(organization_id,offer_id,company_id,snapshot) values(p_org,p_offer,offer.company_id,offer.snapshot) returning id into cid;
 return cid;
end $$;

-- Append immutable company audit metadata in the SAME transaction. Never log terms/PII.
create function gh_private.commercial_audit() returns trigger
language plpgsql security definer set search_path='' as $$
declare cid uuid;rid uuid;
begin
 if tg_table_name='commercial_offers' then cid:=new.company_id;rid:=new.id;
 elsif tg_table_name='commercial_contract_drafts' then cid:=new.company_id;rid:=new.id;
 else select company_id into cid from public.commercial_offers where organization_id=new.organization_id and id=new.offer_id;rid:=new.offer_id;
 end if;
 insert into public.company_events(organization_id,company_id,actor_id,resource,record_id,operation,new_state)
 values(new.organization_id,cid,auth.uid(),tg_table_name,rid,'INSERT',jsonb_build_object('offer_id',to_jsonb(new)->'offer_id','version',to_jsonb(new)->'version'));
 return new;
end $$;
revoke all on function gh_private.commercial_audit() from public,anon,authenticated,service_role;
create trigger commercial_audit after insert on public.commercial_offers for each row execute function gh_private.commercial_audit();
create trigger commercial_audit after insert on public.commercial_offer_approvals for each row execute function gh_private.commercial_audit();
create trigger commercial_audit after insert on public.commercial_contract_drafts for each row execute function gh_private.commercial_audit();

revoke all on function public.gh_commercial_catalog(uuid,text,integer,text,jsonb),public.gh_commercial_release(uuid,uuid),public.gh_commercial_offer(uuid,uuid,uuid,text,jsonb,uuid,uuid),public.gh_commercial_approve(uuid,uuid,text),public.gh_commercial_contract(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.gh_commercial_catalog(uuid,text,integer,text,jsonb),public.gh_commercial_release(uuid,uuid),public.gh_commercial_offer(uuid,uuid,uuid,text,jsonb,uuid,uuid),public.gh_commercial_approve(uuid,uuid,text),public.gh_commercial_contract(uuid,uuid) to authenticated;
commit;
