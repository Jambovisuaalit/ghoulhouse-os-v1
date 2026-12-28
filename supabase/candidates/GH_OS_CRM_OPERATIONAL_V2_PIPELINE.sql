-- REVIEW/DISPOSABLE REHEARSAL ONLY, ends in ROLLBACK.
-- No people, company eligibility or price activation. Not a migration.
-- Before approved production write: verify current stage usage, org and business owner approval.
-- Set gh_os.activation_org to the verified org UUID in THIS session; never hardcode customer IDs in repo.
begin;
do $$
declare org uuid:=nullif(current_setting('gh_os.activation_org',true),'')::uuid;
begin
 if org is null or not exists(select 1 from public.organizations where id=org and active) then raise exception 'Verified active organization required';end if;
 if exists(select 1 from public.sales_pipeline_stages where organization_id=org) then
  raise exception 'Existing stage configuration needs explicit reconciliation; no overwrite';
 end if;
 -- PROSPECT/RESEARCH/QUALIFICATION and the evidence-bound APPROVED marker live on prospects.
 -- Only the six post-approval sales opportunity stages belong in this existing catalog.
 insert into public.sales_pipeline_stages(organization_id,code,label,position,outcome)
 values(org,'approved','APPROVED',10,'open'),(org,'contacted','CONTACTED',20,'open'),
 (org,'discovery','DISCOVERY',30,'open'),(org,'proposal','PROPOSAL',40,'open'),
 (org,'won','WON',50,'won'),(org,'lost','LOST',60,'lost');
 insert into public.sales_stage_transitions(organization_id,from_stage_id,to_stage_id)
 select org,a.id,b.id from (values
 ('approved','contacted'),('contacted','discovery'),('discovery','proposal'),('proposal','won'),
 ('approved','lost'),('contacted','lost'),('discovery','lost'),('proposal','lost')
 ) edge(src,dst) join public.sales_pipeline_stages a on a.organization_id=org and a.code=edge.src
 join public.sales_pipeline_stages b on b.organization_id=org and b.code=edge.dst;
end $$;
rollback;
-- HOLD/BLOCKED are eligibility states, never progression stages. Existing guarded queue/RPCs remain authoritative.
-- WON is a business stage, not proof of customer signature or recognized revenue.
