-- GH_OS_WORK_TASK_COMPLETION_V1
-- Smart Task Completion: lets a finished work task carry its recorded outcome and evidence.
--
-- Review before running against production. public.work_tasks is not created by
-- supabase/migrations, so this candidate is not replayed by the PGlite foundation test.
-- The app probes these two columns on its own: until they exist, task completion keeps the
-- basic one-click path; once they exist, "done" requires the outcome and evidence here.

begin;

alter table public.work_tasks
  add column if not exists completion_outcome text,
  add column if not exists completion_evidence text;

alter table public.work_tasks
  drop constraint if exists work_tasks_completion_outcome_length,
  add constraint work_tasks_completion_outcome_length
    check (completion_outcome is null or char_length(btrim(completion_outcome)) between 3 and 500),
  drop constraint if exists work_tasks_completion_evidence_length,
  add constraint work_tasks_completion_evidence_length
    check (completion_evidence is null or char_length(btrim(completion_evidence)) between 2 and 500);

comment on column public.work_tasks.completion_outcome is
  'Outcome recorded when the task was marked done (Smart Task Completion).';
comment on column public.work_tasks.completion_evidence is
  'Evidence link or customer approval reference recorded when the task was marked done.';

grant select (completion_outcome, completion_evidence) on public.work_tasks to authenticated;
grant update (completion_outcome, completion_evidence) on public.work_tasks to authenticated;
grant select (completion_outcome, completion_evidence) on public.work_tasks to service_role;
grant update (completion_outcome, completion_evidence) on public.work_tasks to service_role;

commit;

-- Rollback (only safe before any completion outcome has been recorded):
-- alter table public.work_tasks drop constraint if exists work_tasks_completion_outcome_length;
-- alter table public.work_tasks drop constraint if exists work_tasks_completion_evidence_length;
-- alter table public.work_tasks drop column if exists completion_outcome, drop column if exists completion_evidence;
