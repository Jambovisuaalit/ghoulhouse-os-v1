# Next Action Engine V1

## Contract
A single first-position **Tee seuraavaksi** card on every role home. An employee's own work_tasks and authorized sales_tasks form one queue. Only the authenticated request client, current verified organization, caller-owned rows and underlying RLS are used. No team task titles, new task execution permissions, outbound messages, automatic approvals or AI inference.

Eligibility precedes priority: active task, explicitly reviewed planning context, all recorded prerequisites `done`. Missing, cancelled, inaccessible or reassigned prerequisites block the recommendation. An unreviewed task is offered for review, never silently treated as dependency-free. Unknown customer impact remains labelled unknown; a saved empty dependency selection is an explicit review. Existing independent task status workflows remain unchanged; the engine is advisory, not a replacement for domain approval guards.

Ranking is deterministic and lexicographic:
1. Recorded critical customer impact.
2. Actual deadline earlier than server evaluation time (not the start of the calendar day).
3. Number of other own tasks immediately unlocked by completion (all other prerequisites already done).
4. Recorded work priority, 5 highest. Sales currently has no priority field: explicit fallback 3/5.
5. Earliest deadline, null last.
6. Stable kind/id tie-breaker.

`customer_impact`: null unknown, 0 no direct impact, 1 minor, 2 significant, 3 critical. It is the employee's recorded assessment, not a verified client SLA or revenue estimate. V1 supports up to 20 prerequisite references across the same employee's work and sales tasks. Cross-employee/team dependencies are deliberately not supported; they need a separately reviewed permission/status projection. No hidden title/record lookup or permission broadening.

## Data and writes
Candidate `supabase/candidates/gh_next_action_engine_v1.sql` adds a security-invoker own-task view, caller-owned planning metadata, a guarded save RPC and a complete snapshot RPC. Metadata is separate from the existing task tables. No migration rewrites, base-table grants/policies or task status mutations. RLS plus trigger checks preserve ownership, tenant, immutable identity, valid references, graph acyclicity and bounded inputs. Advisory locking serializes per-actor graph writes in read-committed isolation; other isolation levels are rejected by the trigger. HTTP save also checks optimistic revision; stale saves return 409. The original planning context stays with its old owner when a task is reassigned, so the new owner must review it again.

One database statement returns a coherent snapshot including completed/cancelled nodes. More than 1000 visible nodes fails explicitly, not a partial ranking. Application schema validation rejects malformed or wrong-tenant/assignee/duplicate responses. Missing SQL, timeout, permission denial or malformed data results in an unavailable state, not zero tasks or fabricated priority. Unreviewed and blocked counts are visible. The chosen task is identified as a recommendation from reviewed tasks if some tasks remain unreviewed.

Fresh SSR after planning or completion reranks immediately. Visible home pages refresh every minute and on window focus, except while the existing unsaved-changes banner is present. Manual refresh is available. No private ranking cache or analytics transmission is introduced.

## Release boundaries
The live work_tasks table predates the repository's canonical migration manifest. This is an explicit SQL **candidate**, not an automatically applied migration. Do not apply it to production from this PR or run fixture DDL there. Deployment alone does not activate the feature: before SQL support is installed, home displays an honest unavailable card and the existing workspace continues to work.

Before production: reconcile/verify the actual work_tasks schema, test the candidate with the actual RLS on an isolated preview database, review existing grants and task ownership, run concurrency tests on PostgreSQL with two sessions, then separately approve/apply SQL and release code. Apply the candidate once; it is not an idempotent installer. Rollback code first; retain planning data pending a retention decision. No production task records are changed by this candidate. The tests model the documented base contract and do not prove live Supabase configuration.

## Five-second acceptance
Automated tests verify a single identifiable title/reason/primary CTA above the fold at desktop and 320px mobile, both themes, axe accessibility, priority cases, persistence and reranking. That is **not** proof that every employee knows what to do within five seconds.

Moderated acceptance test, before claiming success:
- Include each employee/role and representative normal, blocked, overdue, critical and unreviewed scenarios, on their usual device.
- Start timing when the home card becomes visible. Ask: “What will you do next, and why?”
- Pass only when each participant correctly identifies the task and opens the right action within five seconds without prompting. Record failures and revise copy/hierarchy; do not count a fast incorrect guess.
- Separately measure page/data availability; do not hide slow loading by excluding it from operational performance reporting.
- Verify completed work reranks, no inaccessible task is exposed, and missing data clearly directs the employee to their existing task list.

## Reproduction
- `npm run test:next-action`: pure ranking/scope tests.
- `npm run test:next-action:db`: actual candidate against the full repository migration chain plus an explicit disposable work_tasks contract fixture.
- `npm run test:e2e:next-action`: isolated PostgreSQL/Auth fixture + production build + Playwright. No production connection, account or customer message.
- An optional Next Action Engine CI workflow is supplied separately because the publisher cannot add GitHub Actions workflows. Once installed, it runs these commands and uploads local fixture screenshots. The workflow is not installed by this PR. Screenshots do not represent a signed-in production or Vercel preview session.
