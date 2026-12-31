-- Run with psql in a disposable, offline, restored OS database after receiver.sql.
-- Requires one binding, no external notification hooks, and operator table access.
-- Set test.expected_rows explicitly in the isolated session.
begin isolation level repeatable read;
lock table public.crm_intake_records in share row exclusive mode;
create temp table baseline on commit drop as table public.crm_intake_records;
do $$
declare
  expected integer := current_setting('test.expected_rows')::integer;
  lead uuid := gen_random_uuid();
  payload jsonb := '{"company":"QA","name":"QA","email":"qa@example.invalid"}';
begin
  if (select count(*) from baseline) <> expected then raise exception 'Unexpected baseline'; end if;
  perform landing_sync.receive_landing_lead_v1(lead,payload);
  perform landing_sync.receive_landing_lead_v1(lead,payload);
  set constraints all immediate;
  if exists(table baseline except all table public.crm_intake_records)
    or (select count(*) from public.crm_intake_records) <> expected + 1
    or not exists(select from landing_sync.receipts r join public.crm_intake_records i
      on r.intake_id=i.id where r.lead_id=lead and i.review_status='HOLD'
      and i.linked_company_id is null and i.raw_record=payload)
  then raise exception 'Preservation or replay failure'; end if;
end $$;
rollback;
