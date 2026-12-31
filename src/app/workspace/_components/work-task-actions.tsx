import { CheckCircle2, ChevronDown, Play } from "lucide-react";

import type { HomeTask } from "@/lib/dashboard/role-home.server";
import type { TaskCompletionMode } from "@/lib/dashboard/task-completion";

type WorkTask = Extract<HomeTask, { priority: number }>;

const inputStyle = "bg-background min-h-11 w-full rounded-md border px-3 py-2 text-sm";

function TransitionFields({ task, next, focus }: { task: WorkTask; next: "in_progress" | "done"; focus?: boolean }) {
  return (
    <>
      <input type="hidden" name="action" value="transition" />
      <input type="hidden" name="id" value={task.id} />
      <input type="hidden" name="status" value={task.status} />
      <input type="hidden" name="next" value={next} />
      {focus && <input type="hidden" name="from" value="focus" />}
    </>
  );
}

// One completion path for every personal work task: start, then finish with a recorded outcome and evidence.
export function WorkTaskActions({
  task,
  completion,
  variant = "default",
  focus = false,
}: {
  task: WorkTask;
  completion: TaskCompletionMode;
  variant?: "default" | "compact";
  /** Rendered in Focus Mode: after completion the workspace returns to the focus view. */
  focus?: boolean;
}) {
  const quiet =
    variant === "compact"
      ? "inline-flex min-h-11 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted"
      : "gh-secondary-action gap-2";
  const start =
    task.status === "open" ? (
      <form action="/workspace/work-task/save" method="post" className="w-fit gap-0 p-0">
        <TransitionFields task={task} next="in_progress" focus={focus} />
        <button type="submit" className={quiet}>
          <Play size={16} aria-hidden="true" />
          Aloita työ
        </button>
      </form>
    ) : null;

  if (completion === "basic") {
    return (
      <div className="flex flex-wrap gap-2 pt-1">
        {start}
        <form action="/workspace/work-task/save" method="post">
          <TransitionFields task={task} next="done" focus={focus} />
          <button type="submit" className={variant === "compact" ? quiet : "gh-primary-action gap-2"}>
            <CheckCircle2 size={16} aria-hidden="true" />
            {variant === "compact" ? "Merkitse valmiiksi" : "Merkitse valmiiksi ja kirjaa"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-2 pt-1">
      {start}
      <details className="group rounded-lg border">
        <summary className="min-h-11 flex cursor-pointer items-center gap-2 px-3 font-medium">
          <CheckCircle2 size={16} aria-hidden="true" />
          Merkitse valmiiksi ja kirjaa tulos
          <ChevronDown size={16} aria-hidden="true" className="ml-auto transition-transform group-open:rotate-180" />
        </summary>
        <form action="/workspace/work-task/save" method="post" className="gap-3 px-3 pt-2 pb-3">
          <TransitionFields task={task} next="done" focus={focus} />
          <label className="block text-sm font-medium">
            Mitä valmistui?
            <textarea
              className={inputStyle}
              name="outcome"
              rows={2}
              required
              minLength={3}
              maxLength={500}
              placeholder="Kirjaa tulos, joka syntyi."
            />
          </label>
          <label className="block text-sm font-medium">
            Todiste tai asiakkaan hyväksyntä
            <input
              className={inputStyle}
              name="evidence"
              required
              minLength={2}
              maxLength={500}
              placeholder="Linkki todisteeseen tai viite, esim. asiakas hyväksyi 31.12."
            />
          </label>
          <p className="text-muted-foreground text-xs">
            Tehtävä merkitään valmiiksi vain kirjatulla tuloksella ja todisteella.
          </p>
          <button type="submit" className="gh-primary-action gap-2">
            <CheckCircle2 size={16} aria-hidden="true" />
            Tallenna valmis työ
          </button>
        </form>
      </details>
    </div>
  );
}
