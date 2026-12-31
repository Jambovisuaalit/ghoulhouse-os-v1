import Link from "next/link";

import { ViewState } from "@/components/ghoulhouse/patterns";
import { impactLabels, type NextActionTask, recommendNextAction } from "@/lib/dashboard/next-action";
import { dateTime } from "@/lib/workspace/sales-data";

import { NextActionRefresh } from "./next-action-refresh";

export function NextActionCard({ tasks, now }: { tasks: NextActionTask[] | null; now: string }) {
  if (tasks === null)
    return (
      <ViewState
        kind="error"
        title="Seuraavaa tehtävää ei voitu varmentaa"
        description="Suosituksen tietokantatuki tai tehtävätiedot eivät ole saatavilla. Tarkista oma tehtävälista; tietojen puuttuminen ei tarkoita, ettei tehtäviä olisi."
        action={<NextActionRefresh />}
      />
    );
  const result = recommendNextAction(tasks, new Date(now));
  const task = result.task;
  const review = result.review;
  let title = "Ei avoimia omia tehtäviä";
  if (result.activeCount > 0) title = "Tehtävät odottavat edeltäviä töitä";
  if (review && !task) title = "Varmenna seuraavan tehtävän lähtötiedot";
  return (
    <section className="ghds-panel flex min-w-0 flex-col gap-3" aria-label="Tee seuraavaksi" data-next-action="true">
      <p className="gh-eyebrow">Tee seuraavaksi · oma työ</p>
      <h2 className="text-xl font-semibold break-words">{task?.title ?? title}</h2>
      {task && (
        <>
          <p className="text-sm" data-next-action-reason="true">
            {task.customer_impact === 3 ? "Kriittinen asiakasvaikutus. " : ""}
            {result.overdue ? "Määräaika on ylittynyt. " : ""}
            {result.unlockCount > 0 ? `Vapauttaa ${result.unlockCount} muuta omaa tehtävää. ` : ""}
            Kirjattu prioriteetti {task.priority}/5. Riippuvuudet valmiit.
          </p>
          <p className="text-sm">
            Määräaika: {dateTime(task.due_at)} · Asiakasvaikutus:{" "}
            {task.customer_impact === null ? "Arvioimatta" : impactLabels[task.customer_impact]}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link className="gh-primary-action" href={`/workspace/next-action?kind=${task.kind}&id=${task.id}`}>
              Avaa tehtävä
            </Link>
          </div>
        </>
      )}
      {!task && review && (
        <>
          <p className="break-words">{review.title}</p>
          <p className="text-sm">Vahvista asiakasvaikutus ja riippuvuudet ennen aloitussuositusta.</p>
          <Link className="gh-primary-action" href={`/workspace/next-action?kind=${review.kind}&id=${review.id}`}>
            Arvioi tehtävä
          </Link>
        </>
      )}
      {!task && !review && result.activeCount > 0 && (
        <p role="status">
          Avoin, peruttu tai puuttuva edeltävä tehtävä estää suosituksen. Tarkista riippuvuudet tehtävälistasta.
        </p>
      )}
      <p className="text-muted-foreground text-xs">
        {result.unreviewed} arvioimatonta · {result.blocked} riippuvuuksia odottavaa.
        {result.unreviewed > 0 ? " Suositus koskee vain arvioituja tehtäviä." : ""} Päivitetty{" "}
        {dateTime(result.evaluatedAt)}. Ei automaattista yhteydenottoa tai hyväksyntää.
      </p>
      <Link className="self-start underline min-h-11 inline-flex items-center text-sm" href="/workspace/next-action">
        Tarkista oma tehtäväjono
      </Link>
      <NextActionRefresh />
      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer">Miten tehtävä valitaan?</summary>
        <p>
          Kriittinen asiakasvaikutus → erääntynyt määräaika → muiden omien töiden vapauttaminen → kirjattu prioriteetti
          → aikaisin määräaika. Tasatilanne ratkaistaan pysyvällä tehtäväviitteellä.
        </p>
        <p>
          Riippuvuudeltaan estyneitä tehtäviä ei suositella aloitettaviksi. Asiakasvaikutus on käyttäjän kirjaama arvio;
          myyntitehtävän oletusprioriteetti on 3/5. Näkyvä sivu päivittyy minuutin välein ja palattaessa ikkunaan, ei
          tallentamattoman lomakkeen aikana.
        </p>
      </details>
    </section>
  );
}
