import type { ReactNode } from "react";

import Link from "next/link";

import { contractLabels } from "@/lib/commercial/contract-lifecycle";
import { contractReference } from "@/lib/commercial/contract-reference";
import { money } from "@/lib/commercial/persistence";
import type { loadCompanyWork } from "@/lib/crm/company-work";
import { dateTime } from "@/lib/workspace/sales-data";

const taskStatus = { open: "Avoin", done: "Valmis", cancelled: "Peruttu" } as const;

function Panel({
  title,
  count,
  shown,
  children,
}: {
  title: string;
  count: number | null;
  shown: number;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <h3 className="font-semibold">
        {title}
        {count !== null ? ` (${count})` : ""}
      </h3>
      {count === null ? (
        <p role="status">Tietoja ei voitu ladata. Tilaa ei ole vahvistettu.</p>
      ) : count === 0 ? (
        <p>Ei tallennettuja tietueita.</p>
      ) : (
        <>
          {children}
          {count > shown && (
            <p className="text-muted-foreground text-xs">
              Näytetään {shown} / {count} viimeisimmästä tai lähimmästä tietueesta.
            </p>
          )}
        </>
      )}
    </section>
  );
}

export function CompanyWork({ data }: { data: Awaited<ReturnType<typeof loadCompanyWork>> }) {
  const { offers, contracts, opportunities, events, approvals, stages, tasks } = data;
  return (
    <section id="company-work" aria-label="Yrityksen myynti ja kaupallinen aineisto" className="space-y-4">
      <h2 className="text-lg font-semibold">Myynti ja kaupallinen aineisto</h2>
      <Panel title="Myyntimahdollisuudet" count={opportunities?.count ?? null} shown={opportunities?.rows.length ?? 0}>
        <ul className="divide-y">
          {opportunities?.rows.map((row) => {
            const stage = stages.get(row.stage_id);
            return (
              <li key={row.id} className="space-y-1 py-3">
                <Link className="font-medium underline" href={`/workspace/crm/revenue?id=${row.prospect_id}`}>
                  {row.title}
                </Link>
                <p>
                  CRM-vaihe: {stage?.label ?? "Vaihetta ei voitu vahvistaa"}
                  {stage?.outcome === "won" ? " (voitettu CRM:ssä, ei sopimus- tai maksuvahvistus)" : ""}
                </p>
                <p>
                  Arvioitu kuukausiarvo:{" "}
                  {row.estimated_monthly_value_cents === null
                    ? "Ei tiedossa"
                    : money(row.estimated_monthly_value_cents)}
                </p>
                <p>Seuraava toimi: {row.next_action || "Ei kirjattu"}</p>
                <p className="text-muted-foreground text-xs">Päivitetty {dateTime(row.updated_at)}</p>
              </li>
            );
          })}
        </ul>
      </Panel>
      <Panel title="Myyntihistorian muutokset" count={events?.count ?? null} shown={events?.rows.length ?? 0}>
        <ul className="divide-y">
          {events?.rows.map((event) => {
            const before =
              typeof event.old_state?.stage_id === "string" ? stages.get(event.old_state.stage_id)?.label : undefined;
            const after =
              typeof event.new_state.stage_id === "string" ? stages.get(event.new_state.stage_id)?.label : undefined;
            return (
              <li key={event.id} className="py-2">
                <p>
                  {event.operation === "INSERT"
                    ? "Myyntimahdollisuus kirjattu"
                    : before && after && before !== after
                      ? `CRM-vaihe: ${before} → ${after}`
                      : "Myyntimahdollisuutta päivitetty"}
                </p>
                <p className="text-muted-foreground text-xs">{dateTime(event.occurred_at)} · Järjestelmän muutosloki</p>
              </li>
            );
          })}
        </ul>
      </Panel>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Myyntitehtävät" count={tasks?.count ?? null} shown={tasks?.rows.length ?? 0}>
          <ul className="divide-y">
            {tasks?.rows.map((task) => (
              <li key={task.id} className="py-2">
                <Link className="underline" href={`/workspace/crm/revenue?id=${task.prospect_id}`}>
                  {task.title}
                </Link>
                <p>
                  {taskStatus[task.status]} · Määräaika: {task.due_at ? dateTime(task.due_at) : "Ei määritetty"}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Tarjoukset" count={offers?.count ?? null} shown={offers?.rows.length ?? 0}>
          <ul className="divide-y">
            {offers?.rows.map((offer) => (
              <li key={offer.id} className="py-2">
                <Link className="font-medium underline" href={`/workspace/commercial/offers#offer-${offer.id}`}>
                  {offer.title} · v{offer.version}
                </Link>
                <p>
                  {money(offer.total_cents)} sis. ALV · {dateTime(offer.created_at)}
                </p>
                <p>
                  {approvals === null
                    ? "Sisäistä hyväksyntää ei voitu tarkistaa"
                    : approvals.has(offer.id)
                      ? `Sisäisesti hyväksytty ${dateTime(approvals.get(offer.id) ?? null)}`
                      : "Sisäistä hyväksyntää ei kirjattu"}
                </p>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground text-xs">
            Sisäinen hyväksyntä ei osoita tarjouksen lähettämistä tai asiakkaan hyväksyntää.
          </p>
        </Panel>
      </div>
      <Panel title="Sopimukset ja tilat" count={contracts?.count ?? null} shown={contracts?.rows.length ?? 0}>
        <ul className="divide-y">
          {contracts?.rows.map((draft) => (
            <li key={draft.id} className="py-2">
              <p className="font-medium break-all">{contractReference(draft.id)}</p>
              <a
                className="inline-flex min-h-11 items-center underline"
                href={`/workspace/commercial/pdf?kind=contract&id=${draft.id}`}
              >
                Sopimusluonnos (PDF)
              </a>
              <p>
                {contractLabels[draft.status]} · Päivitetty {dateTime(draft.changed_at)}
              </p>
            </li>
          ))}
        </ul>
      </Panel>
      <p className="text-muted-foreground text-xs">
        Sopimus-PDF säilyy luonnosversiona. Tilamerkintä ei vahvista allekirjoitusta tai maksua.
      </p>
    </section>
  );
}
