begin;
-- Source snapshots are immutable aggregates of the authorized live Stripe invoice list.
-- No customer identities, payment credentials, or parallel invoice ledger are stored.
create table gh_private.finance_stripe_invoice_snapshots (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 source_account text not null check(source_account ~ '^acct_[A-Za-z0-9]+$'), captured_at timestamptz not null,
 invoices jsonb not null check(jsonb_typeof(invoices)='array' and jsonb_array_length(invoices)<=10000),
 unique(organization_id,source_account,captured_at)
);
alter table gh_private.finance_stripe_invoice_snapshots enable row level security;
revoke all on gh_private.finance_stripe_invoice_snapshots from public,anon,authenticated,service_role;
create index finance_stripe_snapshots_latest_idx on gh_private.finance_stripe_invoice_snapshots(organization_id,captured_at desc);
-- A separate evidence record, never inferred from an accepted or active status.
create table public.commercial_contract_signatures (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, contract_id uuid not null,
 signed_at timestamptz not null, evidence_reference text not null check(length(btrim(evidence_reference)) between 9 and 1000 and evidence_reference ~ '^https://[^[:space:]]+$'),
 verified_by uuid not null, verified_at timestamptz not null default clock_timestamp(),
 foreign key(organization_id,contract_id) references public.commercial_contract_drafts(organization_id,id),
 foreign key(organization_id,verified_by) references public.memberships(organization_id,profile_id),
 unique(organization_id,contract_id),check(signed_at<=verified_at)
);
alter table public.commercial_contract_signatures enable row level security;
revoke all on public.commercial_contract_signatures from public,anon,authenticated,service_role;
grant select on public.commercial_contract_signatures to authenticated;
create policy commercial_signature_read on public.commercial_contract_signatures for select to authenticated using(gh_private.has_permission(organization_id,'sales.read'));
create function gh_private.record_contract_signature(p_org uuid,p_contract uuid,p_signed_at timestamptz,p_reference text,p_verified boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare signature_id uuid;
begin
 if auth.uid() is null or not gh_private.has_permission(p_org,'management.write') or not gh_private.has_permission(p_org,'sales.read') then raise exception 'Signature verification permission required' using errcode='42501';end if;
 if p_verified is distinct from true or p_signed_at is null or p_signed_at>clock_timestamp() or p_reference is null or length(btrim(p_reference)) not between 9 and 1000 or p_reference !~ '^https://[^[:space:]]+$' then raise exception 'Signed contract evidence required' using errcode='23514';end if;
 if not exists(select 1 from public.commercial_contract_status where organization_id=p_org and id=p_contract and status in('accepted','active','ended')) then raise exception 'Accepted contract required' using errcode='23514';end if;
 insert into public.commercial_contract_signatures(organization_id,contract_id,signed_at,evidence_reference,verified_by) values(p_org,p_contract,p_signed_at,btrim(p_reference),auth.uid()) returning id into signature_id;
 return signature_id;
end $$;
revoke all on function gh_private.record_contract_signature(uuid,uuid,timestamptz,text,boolean) from public,anon,authenticated,service_role;
grant execute on function gh_private.record_contract_signature(uuid,uuid,timestamptz,text,boolean) to authenticated;
create function public.gh_record_contract_signature(p_org uuid,p_contract uuid,p_signed_at timestamptz,p_reference text,p_verified boolean) returns uuid
language sql security invoker set search_path='' as $$ select gh_private.record_contract_signature(p_org,p_contract,p_signed_at,p_reference,p_verified) $$;
revoke all on function public.gh_record_contract_signature(uuid,uuid,timestamptz,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.gh_record_contract_signature(uuid,uuid,timestamptz,text,boolean) to authenticated;

create function gh_private.finance_overview(p_org uuid,p_period text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare start_at timestamptz; end_at timestamptz; local_now timestamp; snapshot gh_private.finance_stripe_invoice_snapshots%rowtype; offers jsonb; contracts jsonb; stripe jsonb;
begin
 if auth.uid() is null or not (gh_private.has_permission(p_org,'finance.read') or gh_private.has_permission(p_org,'management.read')) then raise exception 'Finance summary permission required' using errcode='42501';end if;
 local_now:=now() at time zone 'Europe/Helsinki';
 case p_period
 when 'month' then start_at:=date_trunc('month',local_now) at time zone 'Europe/Helsinki';end_at:=(date_trunc('month',local_now)+interval '1 month') at time zone 'Europe/Helsinki';
 when 'previous' then start_at:=(date_trunc('month',local_now)-interval '1 month') at time zone 'Europe/Helsinki';end_at:=date_trunc('month',local_now) at time zone 'Europe/Helsinki';
 when 'quarter' then start_at:=date_trunc('quarter',local_now) at time zone 'Europe/Helsinki';end_at:=(date_trunc('quarter',local_now)+interval '3 months') at time zone 'Europe/Helsinki';
 when 'year' then start_at:=date_trunc('year',local_now) at time zone 'Europe/Helsinki';end_at:=(date_trunc('year',local_now)+interval '1 year') at time zone 'Europe/Helsinki';
 else raise exception 'Unknown period' using errcode='22023';end case;
 -- A point-in-time offer book; latest version only, open deal without accepted contract.
 select jsonb_build_object('count',count(*),'net_cents',coalesce(sum(o.net_cents),0),'approved_count',count(*) filter(where a.offer_id is not null)) into offers
 from public.commercial_offers o join public.sales_opportunities so on(so.organization_id,so.id)=(o.organization_id,o.opportunity_id)
 join public.sales_pipeline_stages st on(st.organization_id,st.id)=(so.organization_id,so.stage_id)
 left join public.commercial_offer_approvals a on(a.organization_id,a.offer_id)=(o.organization_id,o.id)
 where o.organization_id=p_org and st.outcome='open'
 and not exists(select 1 from public.commercial_offers newer where newer.organization_id=p_org and newer.opportunity_id=o.opportunity_id and newer.version>o.version)
 and not exists(select 1 from public.commercial_contract_status cs join public.commercial_offers co on(co.organization_id,co.id)=(cs.organization_id,cs.offer_id) where cs.organization_id=p_org and co.opportunity_id=o.opportunity_id and cs.status in('accepted','active','ended'));
 select jsonb_build_object('signed_count',count(*) filter(where sig.id is not null),'signed_net_cents',coalesce(sum(o.net_cents) filter(where sig.id is not null),0),'accepted_unsigned_count',count(*) filter(where sig.id is null)) into contracts
 from public.commercial_contract_status cs join public.commercial_offers o on(o.organization_id,o.id)=(cs.organization_id,cs.offer_id)
 left join public.commercial_contract_signatures sig on(sig.organization_id,sig.contract_id)=(cs.organization_id,cs.id)
 where cs.organization_id=p_org and cs.status in('accepted','active');
 select * into snapshot from gh_private.finance_stripe_invoice_snapshots where organization_id=p_org order by captured_at desc,id desc limit 1;
 if found then
   -- Stripe invoice amounts are not a bank or book ledger; never combine currencies.
   with rows as (select * from jsonb_to_recordset(snapshot.invoices) as i(invoice_id text,currency text,status text,finalized_at timestamptz,paid_at timestamptz,net_cents bigint,total_cents bigint,paid_cents bigint,remaining_cents bigint)),
   eur as (select * from rows where currency='eur'),
   billed as (select * from eur where status in('open','paid','uncollectible') and finalized_at>=start_at and finalized_at<end_at),
   paid as (select * from eur where status='paid' and paid_at>=start_at and paid_at<end_at)
   select jsonb_build_object('captured_at',snapshot.captured_at,'excluded_currency_count',(select count(*) from rows where currency is distinct from 'eur'),
    'billed_count',(select count(*) from billed),'billed_gross_cents',(select coalesce(sum(total_cents),0) from billed),
    'billed_net_cents',(select case when count(*) filter(where net_cents is null)>0 then null else coalesce(sum(net_cents),0) end from billed),
    'paid_count',(select count(*) from paid),'paid_cents',(select coalesce(sum(paid_cents),0) from paid),
    'open_count',(select count(*) from eur where status='open'),'open_cents',(select coalesce(sum(remaining_cents),0) from eur where status='open'),
    'uncollectible_count',(select count(*) from eur where status='uncollectible'),'uncollectible_cents',(select coalesce(sum(remaining_cents),0) from eur where status='uncollectible')) into stripe;
 end if;
 return jsonb_build_object('period_start',start_at,'period_end',end_at,'offers',offers,'contracts',contracts,'stripe',stripe);
end $$;
revoke all on function gh_private.finance_overview(uuid,text) from public,anon,authenticated,service_role;
grant execute on function gh_private.finance_overview(uuid,text) to authenticated;
create function public.gh_finance_overview(p_org uuid,p_period text) returns jsonb
language sql stable security invoker set search_path='' as $$ select gh_private.finance_overview(p_org,p_period) $$;
revoke all on function public.gh_finance_overview(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.gh_finance_overview(uuid,text) to authenticated;
commit;
