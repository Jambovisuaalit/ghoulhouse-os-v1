# GH_OS_PRODUCT_DEFINITION_V1

## The definition

**What is it?** An operating system for running a digital agency, from first customer contact to completed delivery.

**Who is it for?** Small agency owners and their sales, administration and production teams.

**Why use it?** To stop losing leads, missing deadlines and chasing scattered information across different tools.

**What is the one thing a user should do?** Complete and record their next highest-priority task.

**Core product promise:** Everyone knows what to do next, who owns it, and when it must be done.

## How the product expresses it

The workspace home opens with **Seuraava tehtäväsi** (`NextTaskPanel`, `/workspace`): one task, drawn from the user's own verified open work and sales task buckets.

- **What to do next** — the single next task title and its instruction; the rest of the day sits below in the existing lists.
- **Who owns it** — shown as `Vastuu: Sinä`. Only the signed-in user's own assigned rows are candidates; organization-wide team lists remain separate and never leak into the personal pick.
- **When it must be done** — the verified due time in Europe/Helsinki, labelled as overdue, today, scheduled, or undated.
- **Complete and record** — the primary action posts the guarded `work-task/save` transition, which records `completed_at`; the completed row then appears under `Valmiit omat työtehtävät`. A sales task links to its guarded task view instead.

### Focus Mode

The home opens with the two current priorities in front of the employee (`Nyt` and `Seuraavaksi`), ranked by the ordering rule below. Every other verified open task waits in a collapsed queue (`Jonossa N tehtävää`) with its own due label, so the next action is never buried under the full list. The queue total comes only from verified bucket counts; when a bucket could not be verified the panel says the count can change and never shows a fabricated number.

`/workspace?focus=1` (`Fokusnäkymä`) is the distraction-free variant: only the two priorities, the queue and a link back to the full working day. It renders nothing else from the role home. The default `/workspace` stays complete, so every existing anchor and role panel keeps working.

### Smart Task Completion

Marking a work task done requires a recorded result, not just a checkbox:

- `outcome` — what was actually finished (3–500 characters after trimming).
- `evidence` — a link (`http`/`https` only) or a plain reference such as a customer approval note (2–500 characters). Other URL schemes are refused.

Both the focus cards and the personal task list use the same guarded form (`WorkTaskActions`). The server validates the fields and stores them in the same guarded update as `status`/`completed_at`; a refused attempt leaves the task untouched.

### Completion handoff

After a recorded completion the workspace returns with `?valmis=<task id>`. Every transition started from Focus Mode returns to `?focus=1` (starting work and completing alike), so the distraction-free view stays in place while the queue advances. The page looks the id up only among the signed-in user's own verified completed rows and shows a confirmation (`TaskCompletedNotice`) with the recorded outcome and evidence above **Seuraava tehtäväsi**. An id that is not in those rows shows no confirmation — the query parameter is presentation only and never a data source.

The completion columns live in `supabase/candidates/gh_os_work_task_completion_v1.sql` (`work_tasks.completion_outcome`, `work_tasks.completion_evidence`), because production `public.work_tasks` is not created by `supabase/migrations`. The save route and the role home probe for these columns:

- columns absent → the basic one-click completion path stays exactly as before;
- columns present → `done` requires outcome and evidence, and the completed list shows the recorded result and evidence;
- probe failed for another reason → completion fails closed (`WorkspaceUnavailable`), never marks a task done without a record.

Applying the candidate SQL switches the gate on without further code changes. The SQL is replay-verified on a disposable PostgreSQL model of `public.work_tasks` by `scripts/work-task-completion-test.mjs` (`npm run db:test:completion`): double-apply idempotency, length constraints, column grants and RLS isolation.

### Ordering rule

1. Period: overdue → today → upcoming → undated.
2. Priority: lower number first (1 is highest, matching the verified queue `queue_priority` scale); sales tasks carry no priority and use the neutral middle value.
3. Earlier due date first; undated last.
4. Id, for a stable tiebreak.

The pick is presentation only: it reuses the already loaded, tenant- and assignee-validated role-home buckets. It performs no extra query and never invents rows.

### Honest states

- No verified open tasks → "Ei seuraavaa tehtävää" (empty), never a fabricated task.
- A bucket or row could not be verified → the card says the next task could not be verified, or marks the choice as provisional; missing data is never shown as zero.
- A bounded list (count greater than loaded rows) also marks the choice as provisional.

## Where it lives

- Selection rule: `src/lib/dashboard/next-task.ts` (`pickFocusTasks`, `pickNextTask`)
- Surface: `src/app/workspace/_components/next-task.tsx`, rendered by `src/app/workspace/_components/role-home-view.tsx` on every role home; focus-only view through `/workspace?focus=1`
- Completion gate: `src/app/workspace/_components/work-task-actions.tsx`, `src/app/workspace/work-task/save/route.ts`, `src/lib/dashboard/task-completion.ts`
- Completion schema candidate: `supabase/candidates/gh_os_work_task_completion_v1.sql`
- Tests: `tests/auth/next-task.test.ts`, `tests/auth/smart-completion.test.ts`
