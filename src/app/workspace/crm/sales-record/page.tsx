import Link from "next/link";
import { redirect } from "next/navigation";

import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import { discoveryInput, handoffInput, lossInput, lossReasons } from "@/lib/crm/sales-record";
import { workspaceContext } from "@/lib/workspace/server";

export default async function SalesRecordPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; saved?: string }>;
}) {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active.id;
  await requirePermission(context.client, org, "sales.read").catch(() => redirect("/403"));
  const params = await searchParams;
  const id = z.uuid().safeParse(params.id);
  const opportunities = await context.client
    .from("sales_opportunities")
    .select("id,title,stage_id,company_id,assigned_to")
    .eq("organization_id", org)
    .eq("assigned_to", context.userId)
    .limit(100);
  if (opportunities.error) return <p role="alert">Myyntimahdollisuuksia ei voitu ladata.</p>;
  const selected = opportunities.data?.find((o) => o.id === (id.success ? id.data : null));
  const write = await requirePermission(context.client, org, "sales.update").then(
    () => true,
    () => false,
  );
  const manager = await requirePermission(context.client, org, "management.write").then(
    () => true,
    () => false,
  );
  const records = selected
    ? await context.client
        .from("crm_sales_records")
        .select("id,kind,created_at,payload")
        .eq("organization_id", org)
        .eq("opportunity_id", selected.id)
        .order("created_at", { ascending: false })
        .limit(50)
    : null;
  const fields = [
    ["current_state", "Nykytilanne"],
    ["need", "Tarve"],
    ["budget", "Budjetti"],
    ["decision_maker", "Päätöksentekijä"],
    ["timeline", "Aikataulu"],
  ] as const;
  return (
    <section className="flex flex-col gap-5">
      <h1>Tarvekartoitus ja kaupan luovutus</h1>
      <form method="get">
        <label htmlFor="opportunity-id">Oma myyntimahdollisuus</label>
        <select
          name="id"
          id="opportunity-id"
          required
          defaultValue={selected?.id ?? ""}
          className="min-h-11 rounded border"
        >
          <option value="" disabled>
            Valitse mahdollisuus
          </option>
          {opportunities.data?.map((o) => (
            <option value={o.id} key={o.id}>
              {o.title}
            </option>
          ))}
        </select>
        <button type="submit" className="min-h-11 rounded border px-3">
          Avaa
        </button>
      </form>
      {params.saved === "true" && <p role="status">Kirjaus tallennettiin.</p>}
      {selected && (
        <>
          <Link href={`/workspace/crm/company?id=${selected.company_id}`} className="underline">
            Yritysprofiili
          </Link>
          {records?.error ? (
            <p role="alert">
              Operatiivisten kirjausten skeemaa ei voitu varmentaa. Uusi migraatio tarvitsee erillisen hyväksynnän.
            </p>
          ) : (
            <>
              {write && (
                <form
                  method="post"
                  action="/workspace/crm/sales-record/save"
                  className="ghds-panel flex flex-col gap-3"
                >
                  <h2>Tarvekartoitus</h2>
                  <input type="hidden" name="kind" value="discovery" />
                  <input type="hidden" name="opportunity_id" value={selected.id} />
                  {fields.map(([key, label]) => (
                    <label key={key}>
                      {label}
                      <textarea name={key} required maxLength={1000} className="block w-full rounded border p-2" />
                    </label>
                  ))}
                  <button type="submit" className="min-h-11 rounded border">
                    Tallenna tarvekartoitus
                  </button>
                </form>
              )}
              {write && (
                <form
                  method="post"
                  action="/workspace/crm/sales-record/save"
                  className="ghds-panel flex flex-col gap-3"
                >
                  <h2>Häviösyy</h2>
                  <input type="hidden" name="kind" value="loss" />
                  <input type="hidden" name="opportunity_id" value={selected.id} />
                  <p>
                    Tallenna vasta siirrettyäsi kaupan sallittua siirtymää pitkin LOST-vaiheeseen. Kirjaus ei muuta
                    vaihetta automaattisesti.
                  </p>
                  <label>
                    Syy
                    <select name="reason" className="block min-h-11 rounded border">
                      {Object.entries(lossReasons).map(([key, label]) => (
                        <option value={key} key={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Perustelu
                    <textarea name="note" required maxLength={1000} className="block w-full rounded border p-2" />
                  </label>
                  <button type="submit" className="min-h-11 rounded border">
                    Tallenna häviösyy
                  </button>
                </form>
              )}
              {manager && write && (
                <form
                  method="post"
                  action="/workspace/crm/sales-record/save"
                  className="ghds-panel flex flex-col gap-3"
                >
                  <h2>Luovutuspyyntö tuotantoon</h2>
                  <input type="hidden" name="kind" value="handoff_request" />
                  <input type="hidden" name="opportunity_id" value={selected.id} />
                  <p>
                    Vain WON-kaupalle ja siihen liittyvälle hyväksytystä tarjouksesta syntyneelle sopimusluonnokselle.
                    Pyyntö odottaa asiakkaan hyväksynnän varmentamista: se ei luo tuotantoprojektia eikä merkitse
                    sopimusta allekirjoitetuksi.
                  </p>
                  <label>
                    Sopimusluonnoksen tunniste
                    <input name="contract_draft_id" required className="block w-full min-h-11 rounded border p-2" />
                  </label>
                  <label>
                    Luovutuksen tiedot
                    <textarea name="note" required maxLength={1000} className="block w-full rounded border p-2" />
                  </label>
                  <button type="submit" className="min-h-11 rounded border">
                    Tallenna ehdollinen luovutuspyyntö
                  </button>
                </form>
              )}
              <h2>Kirjaushistoria</h2>
              {records?.data?.map((r) => {
                const discovery = r.kind === "discovery" ? discoveryInput.safeParse(r.payload) : null;
                const loss = r.kind === "loss" ? lossInput.safeParse(r.payload) : null;
                const handoff = r.kind === "handoff_request" ? handoffInput.safeParse(r.payload) : null;
                const title =
                  (
                    {
                      discovery: "Tarvekartoitus",
                      loss: "Häviösyy",
                      handoff_request: "Ehdollinen luovutuspyyntö",
                    } as Record<string, string>
                  )[r.kind] ?? "Kirjaus";
                return (
                  <article key={r.id} className="ghds-panel flex flex-col gap-3">
                    <h3>{title}</h3>
                    <p>
                      {new Intl.DateTimeFormat("fi-FI", {
                        dateStyle: "short",
                        timeStyle: "short",
                        timeZone: "Europe/Helsinki",
                      }).format(new Date(r.created_at))}
                    </p>
                    {discovery?.success && (
                      <dl className="flex flex-col gap-2">
                        {fields.map(([key, label]) => (
                          <div key={key}>
                            <dt className="font-semibold">{label}</dt>
                            <dd className="whitespace-pre-wrap">{discovery.data[key]}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {loss?.success && (
                      <p>
                        {lossReasons[loss.data.reason]}: {loss.data.note}
                      </p>
                    )}
                    {handoff?.success && (
                      <>
                        <p>Odottaa asiakkaan hyväksynnän tarkistusta. Ei luotua tuotantoprojektia.</p>
                        <p>{handoff.data.note}</p>
                      </>
                    )}
                    {!discovery?.success && !loss?.success && !handoff?.success && (
                      <p role="status">Kirjauksen sisältöä ei voitu varmentaa.</p>
                    )}
                  </article>
                );
              })}
            </>
          )}
        </>
      )}
    </section>
  );
}
