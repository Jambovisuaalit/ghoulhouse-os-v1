import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader, StatusBadge, ViewState } from "@/components/ghoulhouse/patterns";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/authorization.server";
import { dateTime, ownTasks } from "@/lib/workspace/sales-data";
import { workspaceContext } from "@/lib/workspace/server";

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  await requirePermission(context.client, context.active.id, "sales.read").catch(() => redirect("/403"));
  const canUpdate = await requirePermission(context.client, context.active.id, "sales.update").then(
    () => true,
    () => false,
  );
  const state = (await searchParams).state === "done" ? "done" : "open";
  const result = await ownTasks(context.client, context.active.id, context.userId).catch(() => null);
  const tasks = result?.filter((t) => t.status === state);
  return (
    <>
      <PageHeader
        title="Omat tehtävät"
        description="Nykyisen organisaation sinulle osoitetut myyntitehtävät. Tehtävä liittyy aina yrityksen prospektiin."
        action={
          <Button asChild variant="outline">
            <Link href="/workspace/crm/revenue">Luo tehtävä yritykselle</Link>
          </Button>
        }
      />
      <nav aria-label="Tehtävien tila" className="flex gap-4">
        <Link aria-current={state === "open" ? "page" : undefined} href="/workspace/tasks">
          Avoimet
        </Link>
        <Link aria-current={state === "done" ? "page" : undefined} href="/workspace/tasks?state=done">
          Valmiit
        </Link>
      </nav>
      {!tasks ? (
        <ViewState
          kind="error"
          title="Tehtäviä ei voitu ladata"
          description="Tietopalvelu ei ole käytettävissä. Tämä ei tarkoita, ettei sinulla olisi tehtäviä."
          action={<Link href="/workspace/tasks">Yritä uudelleen</Link>}
        />
      ) : (
        <>
          {!tasks.length && (
            <ViewState
              kind="empty"
              title={state === "open" ? "Ei avoimia myyntitehtäviä" : "Ei valmiita tehtäviä"}
              description="Voit lisätä tehtävän yrityksen tutkimus- ja myyntiprosessissa."
            />
          )}
          <ul className="flex flex-col gap-3">
            {tasks.map((task) => (
              <li key={task.id} className="ghds-panel flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <Link href={`/workspace/crm/revenue?id=${task.prospect_id}`} className="font-semibold underline">
                    {task.title}
                  </Link>
                  <span className="text-muted-foreground text-sm">{dateTime(task.due_at)}</span>
                </div>
                <StatusBadge tone={task.status === "done" ? "success" : "neutral"}>
                  {task.status === "done" ? "Valmis" : "Avoin"}
                </StatusBadge>
                {canUpdate && (
                  <form action="/workspace/crm/revenue/save" method="post">
                    <input type="hidden" name="action" value="task-update" />
                    <input type="hidden" name="prospect_id" value={task.prospect_id} />
                    <input type="hidden" name="task_id" value={task.id} />
                    <input type="hidden" name="status" value={task.status === "done" ? "open" : "done"} />
                    <Button variant="outline" type="submit">
                      {task.status === "done" ? "Avaa uudelleen" : "Merkitse valmiiksi"}
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {result?.length === 100 && <p role="status">Näytetään enintään 100 tehtävää määräaikajärjestyksessä.</p>}
    </>
  );
}
