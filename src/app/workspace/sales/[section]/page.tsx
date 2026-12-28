import Link from "next/link";
import { redirect } from "next/navigation";

import { requirePermission } from "@/lib/auth/authorization.server";
import { contactOutcomes, proposedStages, salesSections } from "@/lib/sales/registry";
import { salesNavigation } from "@/lib/workspace/navigation";
import { workspaceContext } from "@/lib/workspace/server";

import { PipelineView } from "../pipeline-view";

export default async function SalesPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ saved?: string; moved?: string }>;
}) {
  const { section } = await params;
  if (section === "queue") redirect("/workspace/crm/queue");
  const current = salesSections.find(([id]) => id === section);
  if (!current) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active.id;
  if (
    !(await requirePermission(context.client, org, "sales.read").then(
      () => true,
      () => false,
    ))
  )
    redirect("/403");
  const write = await requirePermission(context.client, org, "sales.update").then(
    () => true,
    () => false,
  );
  const isWrite = (id: string) => id === "contact" || id === "discovery";
  if (isWrite(section) && !write) redirect("/403");
  if (section === "kanban" || section === "pipeline")
    return <PipelineView context={context} feedback={await searchParams} />;
  const unavailable = (
    <p role="status" className="rounded-lg border p-4">
      Ei saatavilla. Myyntitietolähdettä ei ole kytketty.
    </p>
  );
  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{current[1]}</h1>
      <nav aria-label="Myynti" className="flex flex-wrap gap-3">
        {salesSections
          .filter(([id]) => salesNavigation.has(id) && (write || !isWrite(id)))
          .map(([id, label]) => (
            <Link
              key={id}
              aria-current={section === id ? "page" : undefined}
              className="inline-flex min-h-11 items-center underline"
              href={`/workspace/sales/${id}`}
            >
              {label}
            </Link>
          ))}
      </nav>
      {section === "overview" ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {["Kontaktoitavat", "Tapaamiset", "Avoimet tarjoukset", "Myyntitavoite"].map((label) => (
            <dl key={label} className="rounded-lg border p-4">
              <dt>{label}</dt>
              <dd className="mt-2 font-semibold">Ei saatavilla</dd>
            </dl>
          ))}
        </div>
      ) : section === "kanban" ? (
        <>
          <p>Vaiheet ovat ehdotuksia. Tilasiirrot eivät ole käytössä.</p>
          <section className="flex gap-3 overflow-x-auto" aria-label="Myyntiputki">
            {proposedStages.map((stage) => (
              <section key={stage} className="w-56 shrink-0 rounded-lg border p-3">
                <h2 className="font-semibold">{stage}</h2>
                <p className="mt-4 text-sm">Ei saatavilla</p>
              </section>
            ))}
          </section>
        </>
      ) : section === "pipeline" ? (
        <>
          <section className="overflow-x-auto" aria-label="Myyntirekisteri">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {[
                    "Yritys",
                    "Kaupan arvo",
                    "Vastuuhenkilö",
                    "Viimeisin yhteydenotto",
                    "Seuraava toimenpide",
                    "Kontaktointikelpoisuus",
                  ].map((label) => (
                    <th key={label} scope="col" className="p-3 text-left">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
            </table>
          </section>
          {unavailable}
        </>
      ) : section === "contact" || section === "discovery" ? (
        <>
          <fieldset disabled className="grid gap-3 rounded-lg border p-4">
            <legend>Odottaa käyttöönottoa</legend>
            {section === "contact" ? (
              <>
                <label>
                  Kanava
                  <select className="block min-h-11 w-full rounded border">
                    <option>Puhelu</option>
                    <option>Sähköposti</option>
                    <option>WhatsApp</option>
                  </select>
                </label>
                <label>
                  Lopputulos
                  <select className="block min-h-11 w-full rounded border">
                    {contactOutcomes.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              ["Nykytilanne", "Tarve", "Budjetti", "Päätöksentekijä", "Aikataulu"].map((label) => (
                <label key={label}>
                  {label}
                  <input className="block min-h-11 w-full rounded border" />
                </label>
              ))
            )}
            <label>
              Muistiinpano
              <textarea className="block w-full rounded border" />
            </label>
            <label>
              Seuraava toimenpide
              <input className="block min-h-11 w-full rounded border" />
            </label>
            <button type="button" disabled className="min-h-11 rounded border">
              Tallenna
            </button>
          </fieldset>
          <p role="status">Tallennus edellyttää hyväksyttyä myyntitietuetta ja palvelinvalidointia.</p>
        </>
      ) : (
        unavailable
      )}
    </section>
  );
}
