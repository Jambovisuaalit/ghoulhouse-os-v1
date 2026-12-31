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
- **Complete and record** — the primary action posts the existing guarded `work-task/save` transition, which records `completed_at`; the completed row then appears under `Valmiit omat työtehtävät`. A sales task links to its guarded task view instead.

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

- Selection rule: `src/lib/dashboard/next-task.ts`
- Surface: `src/app/workspace/_components/next-task.tsx`, rendered by `src/app/workspace/_components/role-home-view.tsx` on every role home
- Tests: `tests/auth/next-task.test.ts`
