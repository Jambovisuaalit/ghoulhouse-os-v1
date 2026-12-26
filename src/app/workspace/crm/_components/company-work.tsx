import Link from "next/link";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { money } from "@/lib/commercial/persistence";
import { dateTime, taskRow } from "@/lib/workspace/sales-data";

// Uses the already-authorized, request-scoped sales client. Every query binds tenant + company.
export async function CompanyWork({
  client,
  organization,
  company,
}: {
  client: SupabaseClient;
  organization: string;
  company: string;
}) {
  const [offers, contracts, prospects] = await Promise.all([
    client
      .from("commercial_offers")
      .select("id,title,version,total_cents")
      .eq("organization_id", organization)
      .eq("company_id", company)
      .order("created_at", { ascending: false })
      .limit(20),
    client
      .from("commercial_contract_drafts")
      .select("id,offer_id")
      .eq("organization_id", organization)
      .eq("company_id", company)
      .order("created_at", { ascending: false })
      .limit(20),
    client.from("prospects").select("id").eq("organization_id", organization).eq("company_id", company).limit(2),
  ]);
  const offerRows = z
    .array(z.object({ id: z.uuid(), title: z.string(), version: z.number(), total_cents: z.number() }))
    .safeParse(offers.data);
  const contractRows = z.array(z.object({ id: z.uuid(), offer_id: z.uuid() })).safeParse(contracts.data);
  const prospectRows = z.array(z.object({ id: z.uuid() })).safeParse(prospects.data);
  const prospect = !prospects.error && prospectRows.success ? prospectRows.data[0]?.id : null;
  const tasks = prospect
    ? await client
        .from("sales_tasks")
        .select("id,prospect_id,title,status,due_at,assigned_to")
        .eq("organization_id", organization)
        .eq("prospect_id", prospect)
        .eq("status", "open")
        .order("due_at")
        .limit(20)
    : null;
  const taskRows = z.array(taskRow).safeParse(tasks?.data ?? []);
  return (
    <section aria-label="Yrityksen yhteinen työ" className="grid items-start gap-4 lg:grid-cols-3">
      <section className="ghds-panel flex flex-col gap-3">
        <h3 className="font-semibold">Tarjoukset</h3>
        {offers.error || !offerRows.success ? (
          <p role="status">Tarjoustietoja ei voitu ladata.</p>
        ) : !offerRows.data.length ? (
          <p>Ei tallennettuja tarjouksia.</p>
        ) : (
          <ul className="divide-y">
            {offerRows.data.map((o) => (
              <li key={o.id} className="py-2">
                <Link className="underline" href={`/workspace/commercial/offers#offer-${o.id}`}>
                  {o.title} · v{o.version}
                </Link>
                <p className="text-xs">{money(o.total_cents)} sis. ALV</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="ghds-panel flex flex-col gap-3">
        <h3 className="font-semibold">Sopimukset</h3>
        {contracts.error || !contractRows.success ? (
          <p role="status">Sopimustietoja ei voitu ladata.</p>
        ) : !contractRows.data.length ? (
          <p>Ei sopimusluonnoksia.</p>
        ) : (
          <ul>
            {contractRows.data.map((c) => (
              <li key={c.id}>
                <a
                  className="inline-flex min-h-11 items-center underline"
                  href={`/workspace/commercial/pdf?kind=contract&id=${c.id}`}
                >
                  Sopimusluonnos (PDF)
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="text-muted-foreground text-xs">Luonnos ei osoita allekirjoitusta tai aktiivista asiakkuutta.</p>
      </section>
      <section className="ghds-panel flex flex-col gap-3">
        <h3 className="font-semibold">Avoimet myyntitehtävät</h3>
        {prospects.error || tasks?.error || !taskRows.success ? (
          <p role="status">Tehtäviä ei voitu ladata.</p>
        ) : !taskRows.data.length ? (
          <p>Ei avoimia myyntitehtäviä.</p>
        ) : (
          <ul className="divide-y">
            {taskRows.data.map((task) => (
              <li key={task.id} className="py-2">
                <Link className="underline" href={`/workspace/crm/revenue?id=${task.prospect_id}`}>
                  {task.title}
                </Link>
                <p className="text-xs">{dateTime(task.due_at)}</p>
              </li>
            ))}
          </ul>
        )}
        <p className="text-muted-foreground text-xs">Enintään 20 tietuetta kustakin lähteestä.</p>
      </section>
    </section>
  );
}
