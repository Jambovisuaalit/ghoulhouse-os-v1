import Link from "next/link";

import { ChevronDown } from "lucide-react";

import { StatusBadge } from "@/components/ghoulhouse/patterns";
import { type FocusSelection, type NextTask, pickFocusTasks, type TaskPeriod } from "@/lib/dashboard/next-task";
import type { HomeTask, RoleHomeData } from "@/lib/dashboard/role-home.server";
import type { TaskCompletionMode } from "@/lib/dashboard/task-completion";

import { WorkTaskActions } from "./work-task-actions";

type WorkTask = Extract<HomeTask, { priority: number }>;
type SalesTask = Extract<HomeTask, { prospect_id: string }>;

const clock = new Intl.DateTimeFormat("fi-FI", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Helsinki" });
const shortDate = new Intl.DateTimeFormat("fi-FI", { day: "numeric", month: "numeric", timeZone: "Europe/Helsinki" });
const queuePreview = 5;

function dueText(period: TaskPeriod, due: string | null) {
  if (due === null) return "Ei määräaikaa";
  const at = new Date(due);
  const time = `klo ${clock.format(at)}`;
  if (period === "overdue") return `Myöhässä · erääntyi ${shortDate.format(at)} ${time}`;
  if (period === "today") return `Tänään ${time}`;
  return `Erääntyy ${shortDate.format(at)} ${time}`;
}

function FocusWorkTask({
  task,
  period,
  rank,
  completion,
}: {
  task: WorkTask;
  period: TaskPeriod;
  rank: number;
  completion: TaskCompletionMode;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={task.status === "in_progress" ? "info" : "neutral"}>
          {task.status === "in_progress" ? "Työn alla" : "Avoin"}
        </StatusBadge>
        <span className="text-muted-foreground text-sm">{dueText(period, task.due_at)}</span>
      </div>
      {rank === 1 ? (
        <h2 className="text-2xl font-bold tracking-tight text-balance break-words">{task.title}</h2>
      ) : (
        <h3 className="text-xl font-bold tracking-tight text-balance break-words">{task.title}</h3>
      )}
      {task.description && (
        <details className="text-sm">
          <summary className="min-h-11 flex cursor-pointer items-center font-medium underline">Tehtävän ohje</summary>
          <p className="whitespace-pre-wrap pb-1">{task.description}</p>
        </details>
      )}
      <p className="text-muted-foreground flex flex-wrap gap-x-2 text-sm">
        <span>Vastuu: Sinä</span>
        <span aria-hidden="true">·</span>
        <span>Prioriteetti {task.priority}/5</span>
      </p>
      <WorkTaskActions task={task} completion={completion} />
    </>
  );
}

function FocusSalesTask({ task, period, rank }: { task: SalesTask; period: TaskPeriod; rank: number }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone="info">Myyntitehtävä</StatusBadge>
        <span className="text-muted-foreground text-sm">{dueText(period, task.due_at)}</span>
      </div>
      {rank === 1 ? (
        <h2 className="text-2xl font-bold tracking-tight text-balance break-words">
          <Link
            href={`/workspace/crm/revenue?id=${task.prospect_id}`}
            className="underline decoration-2 underline-offset-4"
          >
            {task.title}
          </Link>
        </h2>
      ) : (
        <h3 className="text-xl font-bold tracking-tight text-balance break-words">
          <Link
            href={`/workspace/crm/revenue?id=${task.prospect_id}`}
            className="underline decoration-2 underline-offset-4"
          >
            {task.title}
          </Link>
        </h3>
      )}
      <p className="text-muted-foreground text-sm">Vastuu: Sinä</p>
      <Link href="/workspace/tasks" className={rank === 1 ? "gh-primary-action" : "gh-secondary-action"}>
        Avaa tehtävä ja kirjaa tulos
      </Link>
    </>
  );
}

function FocusCard({ item, index, completion }: { item: NextTask; index: number; completion: TaskCompletionMode }) {
  const rank = index + 1;
  return (
    <article
      aria-label={`Prioriteetti ${rank}`}
      className={`min-w-0 space-y-3 rounded-xl border p-4 ${rank === 1 ? "bg-muted" : ""}`}
    >
      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <span className="bg-primary text-primary-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-sm tabular-nums">
          {rank}
        </span>
        <span>{rank === 1 ? "Nyt" : "Seuraavaksi"}</span>
      </p>
      {"prospect_id" in item.task ? (
        <FocusSalesTask task={item.task} period={item.period} rank={rank} />
      ) : (
        <FocusWorkTask task={item.task} period={item.period} rank={rank} completion={completion} />
      )}
    </article>
  );
}

function QueuedTasks({ selection, showAllHref }: { selection: FocusSelection; showAllHref: string | null }) {
  const queuedCount = selection.openTotal === null ? null : Math.max(0, selection.openTotal - selection.current.length);
  if (queuedCount === 0) return null;
  const preview = selection.queued.slice(0, queuePreview);
  return (
    <details className="group rounded-xl border px-3">
      <summary className="min-h-11 flex cursor-pointer items-center justify-between gap-2 font-medium">
        {queuedCount === null ? "Jonossa lisää tehtäviä" : `Jonossa ${queuedCount} tehtävää`}
        <ChevronDown size={16} aria-hidden="true" className="transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-3">
        {preview.length > 0 ? (
          <ol className="divide-y">
            {preview.map((item) => (
              <li key={item.task.id} className="flex flex-wrap items-baseline justify-between gap-x-2 py-2 text-sm">
                <span className="font-medium break-words">{item.task.title}</span>
                <span className="text-muted-foreground">{dueText(item.period, item.task.due_at)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted-foreground pt-1 text-sm">
            Jonossa on tehtäviä, joita ei voitu varmentaa. Tietojen puuttuminen ei tarkoita nollaa.
          </p>
        )}
        {preview.length > 0 && queuedCount !== null && queuedCount > preview.length && (
          <p className="text-muted-foreground text-xs">
            Näytetään seuraavat {preview.length}/{queuedCount} jonossa olevaa tehtävää.
          </p>
        )}
        {showAllHref && (
          <Link href={showAllHref} className="inline-flex min-h-11 items-center text-sm font-medium underline">
            Avaa kaikki omat tehtävät
          </Link>
        )}
      </div>
    </details>
  );
}

// Focus Mode: the two current priorities stay actionable, everything else waits visibly in the queue.
function FocusContent({ selection, completion }: { selection: FocusSelection; completion: TaskCompletionMode }) {
  if (selection.state === "ready") {
    return (
      <div className="grid gap-3 md:grid-cols-2">
        {selection.current.map((item, index) => (
          <FocusCard key={`${item.source}:${item.task.id}`} item={item} index={index} completion={completion} />
        ))}
      </div>
    );
  }
  if (selection.state === "empty") {
    return (
      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight text-balance">Ei seuraavaa tehtävää</h2>
        <p className="text-muted-foreground text-sm">
          Avoimia tehtäviä ei ole. Kirjaa seuraava työ, niin se nousee tähän.
        </p>
      </div>
    );
  }
  return (
    <p role="alert" className="text-sm">
      Seuraavaa tehtävää ei voitu varmentaa. Tietojen puuttuminen ei tarkoita nollaa.
    </p>
  );
}

export function NextTaskPanel({
  work,
  salesTasks,
  completion,
  focusOnly = false,
}: {
  work: RoleHomeData["work"];
  salesTasks: RoleHomeData["salesTasks"];
  completion: TaskCompletionMode;
  focusOnly?: boolean;
}) {
  const selection = pickFocusTasks(work, salesTasks);
  return (
    <section
      id="seuraava-tehtava"
      aria-label="Seuraava tehtäväsi"
      className="ghds-panel min-w-0 space-y-3 scroll-mt-24"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="gh-eyebrow">Seuraava tehtäväsi</p>
        {!focusOnly && selection.state === "ready" && (
          <Link href="/workspace?focus=1" className="inline-flex min-h-11 items-center text-sm font-medium underline">
            Fokusnäkymä
          </Link>
        )}
      </div>
      <FocusContent selection={selection} completion={completion} />
      {selection.state === "ready" && (
        <QueuedTasks selection={selection} showAllHref={focusOnly ? null : "#omat-tyotehtavat"} />
      )}
      {selection.state === "ready" && selection.incomplete && (
        <p className="text-muted-foreground text-xs">
          Osa tehtävistä jäi varmentamatta, joten valinnat ja jonon määrä voivat muuttua.
        </p>
      )}
    </section>
  );
}
