import Link from "next/link";
import { redirect } from "next/navigation";

import { ViewState } from "@/components/ghoulhouse/patterns";
import { requirePermission } from "@/lib/auth/authorization.server";
import { activeTask, impactLabels, taskKey } from "@/lib/dashboard/next-action";
import { loadNextActionTasks } from "@/lib/dashboard/next-action.server";
import { workspaceContext } from "@/lib/workspace/server";

import { PersonalTaskActions } from "../_components/personal-management";

export default async function NextActionPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; id?: string }>;
}) {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const params = await searchParams;
  const tasks = await loadNextActionTasks(context.client, context.active.id, context.userId);
  if (!tasks)
    return (
      <ViewState
        kind="error"
        title="Tehtävän priorisointia ei voitu avata"
        description="Tietokantatuki tai tietolähde puuttuu. Mitään muutosta ei tehty."
      />
    );
  const task = tasks.find((row) => row.kind === params.kind && row.id === params.id && activeTask(row));
  const canManageWork =
    task?.kind === "work" &&
    (await Promise.all(
      (["management.read", "management.write"] as const).map((permission) =>
        requirePermission(context.client, context.active?.id ?? "", permission).then(
          () => true,
          () => false,
        ),
      ),
    ).then((rights) => rights.every(Boolean)));
  const blocked =
    task?.dependencies?.some((edge) => tasks.find((row) => taskKey(row) === taskKey(edge))?.status !== "done") ?? true;
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold">Oma seuraava toimenpide</h1>
      <Link className="gh-secondary-action self-start" href="/workspace">
        Palaa työpöydälle
      </Link>
      {task ? (
        <section className="ghds-panel flex min-w-0 flex-col gap-4" aria-label="Tehtävän priorisointi">
          <h2 className="text-xl font-semibold break-words">{task.title}</h2>
          {task.description && <p className="whitespace-pre-wrap break-words">{task.description}</p>}
          {task.kind === "sales" && (
            <Link className="gh-secondary-action self-start" href={`/workspace/crm/revenue?id=${task.prospect_id}`}>
              Avaa myyntitehtävän tiedot
            </Link>
          )}
          {canManageWork && !blocked && task.revision !== null && (
            <PersonalTaskActions
              task={{
                id: task.id,
                organization_id: task.organization_id,
                assigned_to: task.assigned_to,
                title: task.title,
                due_at: task.due_at,
                priority: task.priority,
                description: null,
                status: task.status === "in_progress" ? "in_progress" : "open",
              }}
            />
          )}
          <p>Asiakasvaikutus on oma kirjattu arvio, ei automaattisesti varmennettu liiketoimintatieto.</p>
          <details open={task.revision === null}>
            <summary className="min-h-11 cursor-pointer font-semibold">Vaikutus ja riippuvuudet</summary>
            <form action="/workspace/next-action/save" method="post" className="flex flex-col gap-4">
              <input type="hidden" name="kind" value={task.kind} />
              <input type="hidden" name="id" value={task.id} />
              <input type="hidden" name="revision" value={task.revision ?? 0} />
              <label htmlFor="next-action-impact">Asiakasvaikutus</label>
              <select
                id="next-action-impact"
                className="min-h-11 rounded-md border bg-background px-3"
                name="impact"
                defaultValue={task.customer_impact ?? "unknown"}
              >
                <option value="unknown">Ei vielä arvioitu</option>
                {impactLabels.map((label, index) => (
                  <option key={label} value={index}>
                    {label}
                  </option>
                ))}
              </select>
              <fieldset className="flex min-w-0 flex-col gap-2">
                <legend className="font-semibold">Tehtävän edellytykset</legend>
                <p className="text-sm">
                  Valitse omat tehtävät, joiden tulee olla valmiit ensin. Tyhjä valinta vahvistaa, ettei tällä
                  tehtävällä ole kirjattuja riippuvuuksia. Enintään 20 riippuvuutta.
                </p>
                <div className="max-h-72 overflow-auto rounded-md border p-3">
                  {tasks
                    .filter((row) => taskKey(row) !== taskKey(task) && row.status !== "cancelled")
                    .map((row) => (
                      <label className="flex min-h-11 items-center gap-3 break-words" key={taskKey(row)}>
                        <input
                          type="checkbox"
                          name={`dep:${row.kind}:${row.id}`}
                          value="on"
                          defaultChecked={task.dependencies?.some((edge) => taskKey(edge) === taskKey(row)) ?? false}
                        />
                        <span>
                          {row.title} · {row.status === "done" ? "Valmis" : "Kesken"} ·{" "}
                          {row.kind === "work" ? "Työtehtävä" : "Myyntitehtävä"}
                        </span>
                      </label>
                    ))}
                </div>
                {blocked && (
                  <p role="status">
                    Riippuvuuksia ei ole vielä varmennettu valmiiksi. Poistunut, peruttu tai toiselle siirretty edeltävä
                    tehtävä vaatii uuden arvion. Tallentaminen poistaa valinnoista puuttuvat riippuvuudet.
                  </p>
                )}
              </fieldset>
              <button type="submit" className="gh-primary-action self-start">
                Vahvista vaikutus ja riippuvuudet
              </button>
            </form>
          </details>
        </section>
      ) : (
        <p role="status">
          Valitse oma avoin tehtävä. Valmis, poistunut tai siirretty tehtävä ei ole enää valittavissa.
        </p>
      )}
      <nav className="ghds-panel flex flex-col gap-2" aria-label="Omat avoimet tehtävät">
        {tasks.filter(activeTask).map((row) => (
          <Link
            className="inline-flex min-h-11 items-center underline break-words"
            key={taskKey(row)}
            href={`/workspace/next-action?kind=${row.kind}&id=${row.id}`}
          >
            {row.title}
          </Link>
        ))}
      </nav>
    </div>
  );
}
