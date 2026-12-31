import Link from "next/link";

import { CheckCircle2, Play } from "lucide-react";

import { StatusBadge } from "@/components/ghoulhouse/patterns";
import { type NextTaskSelection, pickNextTask, type TaskPeriod } from "@/lib/dashboard/next-task";
import type { HomeTask, RoleHomeData } from "@/lib/dashboard/role-home.server";

type WorkTask = Extract<HomeTask, { priority: number }>;
type SalesTask = Extract<HomeTask, { prospect_id: string }>;

const clock = new Intl.DateTimeFormat("fi-FI", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Helsinki" });
const shortDate = new Intl.DateTimeFormat("fi-FI", { day: "numeric", month: "numeric", timeZone: "Europe/Helsinki" });

function dueText(period: TaskPeriod, due: string | null) {
  if (due === null) return "Ei määräaikaa";
  const at = new Date(due);
  const time = `klo ${clock.format(at)}`;
  if (period === "overdue") return `Myöhässä · erääntyi ${shortDate.format(at)} ${time}`;
  if (period === "today") return `Tänään ${time}`;
  return `Erääntyy ${shortDate.format(at)} ${time}`;
}

function TransitionForm({
  task,
  next,
  children,
}: {
  task: WorkTask;
  next: "in_progress" | "done";
  children: React.ReactNode;
}) {
  return (
    <form action="/workspace/work-task/save" method="post">
      <input type="hidden" name="action" value="transition" />
      <input type="hidden" name="id" value={task.id} />
      <input type="hidden" name="status" value={task.status} />
      <input type="hidden" name="next" value={next} />
      <button type="submit" className={`${next === "done" ? "gh-primary-action" : "gh-secondary-action"} gap-2`}>
        {children}
      </button>
    </form>
  );
}

function NextWorkTask({ task, period }: { task: WorkTask; period: TaskPeriod }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={task.status === "in_progress" ? "info" : "neutral"}>
          {task.status === "in_progress" ? "Työn alla" : "Avoin"}
        </StatusBadge>
        <span className="text-muted-foreground text-sm">{dueText(period, task.due_at)}</span>
      </div>
      <h2 className="text-2xl font-bold tracking-tight text-balance break-words">{task.title}</h2>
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
      <div className="flex flex-wrap gap-2">
        <TransitionForm task={task} next="done">
          <CheckCircle2 size={16} aria-hidden="true" />
          Merkitse valmiiksi ja kirjaa
        </TransitionForm>
        {task.status === "open" && (
          <TransitionForm task={task} next="in_progress">
            <Play size={16} aria-hidden="true" />
            Aloita työ
          </TransitionForm>
        )}
      </div>
    </div>
  );
}

function NextSalesTask({ task, period }: { task: SalesTask; period: TaskPeriod }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone="info">Myyntitehtävä</StatusBadge>
        <span className="text-muted-foreground text-sm">{dueText(period, task.due_at)}</span>
      </div>
      <h2 className="text-2xl font-bold tracking-tight text-balance break-words">
        <Link
          href={`/workspace/crm/revenue?id=${task.prospect_id}`}
          className="underline decoration-2 underline-offset-4"
        >
          {task.title}
        </Link>
      </h2>
      <p className="text-muted-foreground text-sm">Vastuu: Sinä</p>
      <Link href="/workspace/tasks" className="gh-primary-action">
        Avaa tehtävä ja kirjaa tulos
      </Link>
    </div>
  );
}

// One focal instruction from the verified personal buckets: what to do next, who owns it and when.
function NextTaskContent({ selection }: { selection: NextTaskSelection }) {
  if (selection.state === "ready" && selection.next) {
    const { next, incomplete } = selection;
    return (
      <>
        {"prospect_id" in next.task ? (
          <NextSalesTask task={next.task} period={next.period} />
        ) : (
          <NextWorkTask task={next.task} period={next.period} />
        )}
        {incomplete && (
          <p className="text-muted-foreground text-xs">
            Osa tehtävistä jäi varmentamatta, joten seuraava valinta voi muuttua.
          </p>
        )}
      </>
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
}: {
  work: RoleHomeData["work"];
  salesTasks: RoleHomeData["salesTasks"];
}) {
  return (
    <section id="seuraava-tehtava" aria-label="Seuraava tehtävä" className="ghds-panel min-w-0 space-y-3 scroll-mt-24">
      <p className="gh-eyebrow">Seuraava tehtäväsi</p>
      <NextTaskContent selection={pickNextTask(work, salesTasks)} />
    </section>
  );
}
