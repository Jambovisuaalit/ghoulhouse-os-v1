import type { ReactNode } from "react";

import { redirect } from "next/navigation";

import { requirePermission } from "@/lib/auth/authorization.server";
import { workspaceContext } from "@/lib/workspace/server";

const criteria = [
  ["industry", "Toimiala"],
  ["region", "Alue"],
  ["employee_count", "Henkilöstömäärä"],
  ["project_value", "Projektikoko"],
  ["decision_maker", "Päätöksentekijä"],
] as const;
const taskLabels: Record<string, string> = { open: "Avoin", done: "Valmis", cancelled: "Peruttu" };
const eventLabels: Record<string, string> = {
  crm_companies: "Yritystiedot",
  crm_contacts: "Yhteyshenkilö",
  crm_contact_history: "Yhteydenottohistoria",
  prospects: "Prospekti",
  prospect_research: "Tutkimuslähde",
  prospect_verifications: "Varmennus",
  prospect_reviews: "Hyväksyntä",
  sales_opportunities: "Myyntimahdollisuus",
  sales_tasks: "Tehtävä",
  suppression_list: "Markkinointikielto",
};
const field = "w-full rounded-md border bg-transparent p-2";
function Form({ action, prospect, children }: { action: string; prospect?: string; children: ReactNode }) {
  return (
    <form
      data-action={action}
      aria-label={
        {
          prospect: "Uusi prospekti",
          research: "Tutkimuslähde",
          verification: "Kriteerin varmennus",
          review: "Johdon päätös",
          opportunity: "Uusi myyntimahdollisuus",
          checks: "Kelpoisuustarkistukset",
          task: "Uusi tehtävä",
          "task-update": "Tehtävän päivitys",
          "opportunity-update": "Myyntimahdollisuuden päivitys",
        }[action] ?? "CRM-toiminto"
      }
      method="post"
      action="/workspace/crm/revenue/save"
      className="space-y-3 rounded-lg border p-4"
    >
      <input type="hidden" name="action" value={action} />
      {prospect && <input type="hidden" name="prospect_id" value={prospect} />}
      {children}
      <button type="submit" className="rounded-md bg-[#C9282D] px-4 py-2 text-white">
        Tallenna
      </button>
    </form>
  );
}

export default async function RevenuePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; id?: string; company?: string; companyQuery?: string; companyPage?: string }>;
}) {
  const params = await searchParams;
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const { client } = context;
  const org = context.active.id;
  const allowed = await requirePermission(client, org, "sales.read").then(
    () => true,
    () => false,
  );
  if (!allowed) redirect("/403");
  const [canCreate, canReview, canUpdate] = await Promise.all([
    requirePermission(client, org, "sales.create").then(
      () => true,
      () => false,
    ),
    requirePermission(client, org, "management.write").then(
      () => true,
      () => false,
    ),
    requirePermission(client, org, "sales.update").then(
      () => true,
      () => false,
    ),
  ]);
  const query = typeof params.companyQuery === "string" ? params.companyQuery.trim().slice(0, 100) : "";
  const requestedPage = Number(params.companyPage ?? "1");
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1;
  const pageSize = 100;
  const start = (page - 1) * pageSize;
  let companyQuery = client.from("crm_companies").select("id,name").eq("organization_id", org);
  if (query) companyQuery = companyQuery.ilike("name", `%${query.replace(/[\\%_]/g, "\\$&")}%`);
  const [prospects, companies, opportunities, stages] = await Promise.all([
    client
      .from("prospects")
      .select("id,company_id,next_action,assigned_to")
      .eq("organization_id", org)
      .order("updated_at", { ascending: false })
      .limit(50),
    companyQuery
      .order("name")
      .order("id")
      .range(start, start + pageSize),
    client
      .from("sales_opportunities")
      .select("id,title,stage_id,next_action,prospect_id,assigned_to")
      .eq("organization_id", org)
      .limit(50),
    client
      .from("sales_pipeline_stages")
      .select("id,label")
      .eq("organization_id", org)
      .eq("active", true)
      .order("position"),
  ]);
  if (prospects.error || companies.error || opportunities.error || stages.error)
    return <p role="alert">Myyntitietoja ei voitu ladata. Tarkista testiympäristön tietokanta.</p>;
  const selection =
    params.id || params.company
      ? await client
          .from("prospects")
          .select("id,company_id,next_action,assigned_to")
          .eq("organization_id", org)
          .eq(params.id ? "id" : "company_id", params.id ?? params.company ?? "")
          .maybeSingle()
      : null;
  if (selection?.error) return <p role="alert">Prospektin valintaa ei voitu varmentaa.</p>;
  const selected = selection?.data ?? null;
  const selectedCompanyId = selected?.company_id ?? (selected ? null : params.company);
  const selectedCompany = selectedCompanyId
    ? await client
        .from("crm_companies")
        .select("id,name,status,icp_score,assigned_to,customer_check,contact_check,marketing_check")
        .eq("organization_id", org)
        .eq("id", selectedCompanyId)
        .maybeSingle()
    : null;
  if (selectedCompany?.error) return <p role="alert">Yritystietoja ei voitu varmentaa.</p>;
  const company = selectedCompany?.data ?? null;
  const readiness = selected?.company_id
    ? await client.rpc("gh_crm_ready", { p_org: org, p_company: selected.company_id })
    : null;
  const contactReviewability =
    selected?.company_id && canReview
      ? await client.rpc("gh_contact_reviewable", { p_org: org, p_company: selected.company_id })
      : null;
  const [tasks, events] = selected
    ? await Promise.all([
        client
          .from("sales_tasks")
          .select("id,title,status,due_at,assigned_to")
          .eq("organization_id", org)
          .eq("prospect_id", selected.id)
          .order("created_at", { ascending: false })
          .limit(100),
        client
          .from("company_events")
          .select("id,resource,operation,old_state,new_state,occurred_at,actor_id")
          .eq("organization_id", org)
          .eq("company_id", selected.company_id ?? "")
          .order("occurred_at", { ascending: false })
          .limit(100),
      ])
    : [null, null];
  const evidence = selected
    ? await Promise.all([
        client
          .from("prospect_research")
          .select("id,source_url,finding,created_at")
          .eq("organization_id", org)
          .eq("prospect_id", selected.id)
          .order("created_at", { ascending: false })
          .limit(100),
        client
          .from("prospect_verifications")
          .select("id,criterion,result,note,created_at")
          .eq("organization_id", org)
          .eq("prospect_id", selected.id)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(500),
        client
          .from("prospect_reviews")
          .select("id,decision,reason,created_at")
          .eq("organization_id", org)
          .eq("prospect_id", selected.id)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(100),
      ])
    : null;
  const evidenceError =
    Boolean(evidence?.some((result) => result.error)) ||
    Boolean(readiness?.error) ||
    Boolean(tasks?.error) ||
    Boolean(events?.error);
  const research = evidence?.[0].data ?? [];
  const verifications = evidence?.[1].data ?? [];
  const reviews = evidence?.[2].data ?? [];
  const confirmed = criteria.filter(
    ([key]) => verifications.find((item) => item.criterion === key)?.result === "confirmed",
  ).length;
  const eligible = readiness?.data === true;
  const qualificationReviewable =
    confirmed === 5 &&
    company?.status === "OK" &&
    company.icp_score === 100 &&
    company.customer_check === "clear" &&
    company.contact_check === "clear" &&
    company.marketing_check === "clear";
  const contactReviewable = !contactReviewability?.error && contactReviewability?.data === true;
  const reviewable = contactReviewable || qualificationReviewable;
  const candidates = companies.data.slice(0, pageSize);
  if (!selected && company && !candidates.some((item) => item.id === company.id)) {
    candidates.unshift({ id: company.id, name: company.name });
  }
  const candidateIds = candidates.map((item) => item.id);
  // Keep the duplicate check independent of the 50 newest prospects.
  const recentCompanyIds = [...new Set(prospects.data.flatMap((item) => (item.company_id ? [item.company_id] : [])))];
  const [linked, recentCompanies] = await Promise.all([
    candidateIds.length
      ? client.from("prospects").select("id,company_id").eq("organization_id", org).in("company_id", candidateIds)
      : null,
    recentCompanyIds.length
      ? client.from("crm_companies").select("id,name").eq("organization_id", org).in("id", recentCompanyIds)
      : null,
  ]);
  if (linked?.error || recentCompanies?.error) return <p role="alert">Yritysvalintaa ei voitu varmentaa.</p>;
  const linkedByCompany = new Map((linked?.data ?? []).map((item) => [item.company_id, item.id]));
  const availableCompanies = candidates.filter((item) => !linkedByCompany.has(item.id));
  const companyPageHref = (number: number) => {
    const next = new URLSearchParams({ companyPage: String(number) });
    if (query) next.set("companyQuery", query);
    if (params.id) next.set("id", params.id);
    else if (params.company) next.set("company", params.company);
    return `/workspace/crm/revenue?${next.toString()}`;
  };
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">Myynnin työtila</h1>
      {params.saved === "true" && (
        <p role="status">Tallennuspyyntö käsitelty. Tarkista tallennettu tietue historiasta.</p>
      )}
      {!canCreate && !canReview && <p>Vain luku: sinulla ei ole kirjoitusoikeuksia.</p>}
      {canCreate && (
        <section className="space-y-3 rounded-lg border p-4">
          <form aria-label="Hae prospektin yritys" method="get" action="/workspace/crm/revenue" className="space-y-2">
            {params.id && <input type="hidden" name="id" value={params.id} />}
            {!params.id && params.company && <input type="hidden" name="company" value={params.company} />}
            <label className="block">
              Hae yrityksen nimellä
              <input className={field} name="companyQuery" defaultValue={query} maxLength={100} type="search" />
            </label>
            <button type="submit" className="rounded-md border px-4 py-2">
              Hae
            </button>
          </form>
          <p>Yritysten sivu {page}. Hae nimellä tai selaa kaikkia yrityksiä.</p>
          <nav aria-label="Yritysvalitsimen sivut" className="flex gap-4">
            {page > 1 && (
              <a className="underline" href={companyPageHref(page - 1)}>
                Edellinen
              </a>
            )}
            {companies.data.length > pageSize && (
              <a className="underline" href={companyPageHref(page + 1)}>
                Seuraava
              </a>
            )}
          </nav>
          {candidates
            .filter((item) => linkedByCompany.has(item.id))
            .map((item) => (
              <a
                key={item.id}
                className="block underline"
                href={`/workspace/crm/revenue?id=${linkedByCompany.get(item.id)}`}
              >
                Avaa olemassa oleva prospekti: {item.name}
              </a>
            ))}
          {!availableCompanies.length && <p>Tällä sivulla ei ole uusia prospektiksi valittavia yrityksiä.</p>}
        </section>
      )}
      {canCreate && availableCompanies.length > 0 && (
        <Form action="prospect">
          <h2 className="font-semibold">Uusi prospekti</h2>
          <label className="block">
            Yritys
            <select
              className={field}
              name="company_id"
              required
              defaultValue={
                !selected && company && availableCompanies.some((item) => item.id === company.id) ? company.id : ""
              }
            >
              <option value="" disabled>
                Valitse yritys
              </option>
              {availableCompanies.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Seuraava toimenpide
            <input className={field} name="next_action" maxLength={500} />
          </label>
        </Form>
      )}
      <section className="space-y-2">
        <h2 className="font-semibold">Prospektit (enintään 50)</h2>
        {prospects.data.length === 0 && <p>Ei prospekteja.</p>}
        {prospects.data.map((item) => (
          <a className="block rounded-md border p-3" key={item.id} href={`/workspace/crm/revenue?id=${item.id}`}>
            {recentCompanies?.data?.find((c) => c.id === item.company_id)?.name ??
              item.company_id ??
              "Tunnistus avoinna"}{" "}
            — {item.next_action || "Ei seuraavaa toimenpidettä"}
          </a>
        ))}
      </section>
      {selected && evidenceError && (
        <p role="alert">Prospektin historiaa ei voitu ladata. Kirjoitustoiminnot estetty.</p>
      )}
      {selected && !evidenceError && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">{company?.name ?? "Prospekti"}</h2>
          <p>
            CRM: {company?.status ?? "Tuntematon"} · ICP: {confirmed}/5 · CRM-pisteet:{" "}
            {company?.icp_score ?? "Ei tietoa"}
          </p>
          <h3 className="font-semibold">Tutkimus ja lähdehistoria</h3>
          {research.length === 0 && <p>Ei tutkimustietoja.</p>}
          {research.map((item) => (
            <article key={item.id} className="rounded border p-3 break-all">
              <p>{item.finding}</p>
              <p>{item.source_url}</p>
              <time>{item.created_at}</time>
            </article>
          ))}
          {canCreate && (
            <Form action="research" prospect={selected.id}>
              <label className="block">
                Lähdeosoite
                <input className={field} type="url" name="source_url" required maxLength={2000} />
              </label>
              <label className="block">
                Havainto
                <textarea className={field} name="finding" required maxLength={2000} />
              </label>
            </Form>
          )}
          <h3 className="font-semibold">ICP-varmennus</h3>
          {criteria.map(([key, label]) => (
            <p key={key}>
              {label}: {verifications.find((item) => item.criterion === key)?.result ?? "Varmennus puuttuu"}
            </p>
          ))}
          {canCreate && research.length > 0 && (
            <Form action="verification" prospect={selected.id}>
              <label className="block">
                Kriteeri
                <select className={field} name="criterion">
                  {criteria.map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                Lähde
                <select className={field} name="research_id">
                  {research.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.finding.slice(0, 100)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                Tulos
                <select className={field} name="result">
                  <option value="unknown">Epäselvä</option>
                  <option value="confirmed">Vahvistettu</option>
                  <option value="rejected">Ei täyty</option>
                </select>
              </label>
              <label className="block">
                Perustelu
                <textarea className={field} name="note" required maxLength={1000} />
              </label>
            </Form>
          )}
          <h3 className="font-semibold">Asiakkuus-, kontaktointi- ja markkinointitarkistukset</h3>
          <p>
            Tuntematon tai estetty tulos sulkee aktiivisen jonon. Tulos ei itsessään ole markkinointilupa tai
            lähetysoikeus.
          </p>
          {canReview && (
            <Form action="checks" prospect={selected.id}>
              {(
                [
                  ["customer_check", "Asiakkuushistoria"],
                  ["contact_check", "Kontaktointihistoria"],
                  ["marketing_check", "Markkinointikiellot"],
                ] as const
              ).map(([key, label]) => (
                <label className="block" key={key} htmlFor={`check-${key}`}>
                  {label}
                  <select
                    className={field}
                    name={key}
                    id={`check-${key}`}
                    aria-label={label}
                    defaultValue={company?.[key] ?? "unknown"}
                  >
                    <option value="unknown">Tarkistamatta</option>
                    <option value="clear">Tarkistettu, ei estettä</option>
                    <option value="blocked">Estetty</option>
                  </select>
                </label>
              ))}
            </Form>
          )}
          <h3 className="font-semibold">Johdon hyväksyntä</h3>
          <p>
            Kontaktointikelpoisuus ja myyntikvalifiointi ovat eri portteja. Ensiyhteydenotto voi olla sallittu, vaikka
            projektikoko ja päätöksentekijä ovat vielä vahvistamatta. Myyntimahdollisuus ja tarjoukset edellyttävät
            edelleen kaikkien myyntikriteerien varmennusta.
          </p>
          <p>
            Kontaktointihyväksynnän edellytykset:{" "}
            {contactReviewability?.error
              ? "Ei voitu tarkistaa"
              : contactReviewable
                ? "Täyttyvät, odottaa johdon päätöstä"
                : "Eivät täyty tai ei tarkistusoikeutta"}
            . Myyntikvalifioinnin portti: {eligible ? "Täyttyy" : "Ei täyty"}.
          </p>
          {reviews.map((item) => (
            <p key={item.id}>
              {item.decision} — {item.reason} — {item.created_at}
            </p>
          ))}
          {canReview && (
            <Form action="review" prospect={selected.id}>
              <label className="block">
                Päätös
                <select className={field} name="decision">
                  <option>EPÄSELVÄ</option>
                  <option>HOLD</option>
                  <option disabled={company?.status !== "ESTO"}>ESTO</option>
                  <option disabled={!reviewable}>OK</option>
                </select>
              </label>
              <label className="block">
                Perustelu
                <textarea className={field} name="reason" required maxLength={1000} />
              </label>
            </Form>
          )}
          <h3 className="font-semibold">Myyntimahdollisuus</h3>
          {canCreate &&
          eligible &&
          reviews[0]?.decision === "OK" &&
          company?.assigned_to === context.userId &&
          stages.data.length > 0 ? (
            <Form action="opportunity" prospect={selected.id}>
              <label className="block">
                Nimi
                <input className={field} name="title" required maxLength={200} />
              </label>
              <label className="block">
                Myyntivaihe
                <select className={field} name="stage_id">
                  {stages.data.map((stage) => (
                    <option key={stage.id} value={stage.id}>
                      {stage.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                Arvioitu kuukausiarvo sentteinä (ALV 0 %)
                <input
                  className={field}
                  name="estimated_monthly_value_cents"
                  type="number"
                  min={0}
                  max={1000000000}
                  step={1}
                />
              </label>
              <label className="block">
                Seuraava toimenpide
                <input className={field} name="next_action" maxLength={500} required />
              </label>
            </Form>
          ) : (
            <p>
              Luonti edellyttää hyväksyntää, CRM-kelpoisuutta, omaa vastuuta, aktiivista vaihetta ja kirjoitusoikeutta.
            </p>
          )}
          <h3 id="followup-task" tabIndex={-1} className="scroll-mt-24 font-semibold">
            Vastuulliset tehtävät
          </h3>
          {canCreate && (
            <Form action="task" prospect={selected.id}>
              <label className="block">
                Tehtävä
                <input className={field} name="title" required maxLength={200} />
              </label>
              <label className="block">
                Määräpäivä (Suomen aika)
                <input className={field} name="due_date" type="date" />
              </label>
              <label className="block">
                Myyntimahdollisuus (valinnainen)
                <select className={field} name="opportunity_id" defaultValue="">
                  <option value="">Yrityksen yleinen tehtävä</option>
                  {opportunities.data
                    .filter((item) => item.prospect_id === selected.id)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title}
                      </option>
                    ))}
                </select>
              </label>
              <p>Tehtävä osoitetaan omalle varmennetulle käyttäjällesi.</p>
            </Form>
          )}
          {tasks?.data?.map((task) => (
            <article className="rounded border p-3" key={task.id}>
              <p>
                {task.title} · {taskLabels[task.status] ?? task.status} · {task.due_at ?? "Ei määräaikaa"}
              </p>
              {canUpdate && task.assigned_to === context.userId && (
                <Form action="task-update" prospect={selected.id}>
                  <input type="hidden" name="task_id" value={task.id} />
                  <label className="block">
                    Tehtävän tila
                    <select className={field} name="status" defaultValue={task.status}>
                      <option value="open">Avoin</option>
                      <option value="done">Valmis</option>
                      <option value="cancelled">Peruttu</option>
                    </select>
                  </label>
                </Form>
              )}
            </article>
          ))}
          <h3 className="font-semibold">Myyntivaiheen ja seuraavan toimenpiteen päivitys</h3>
          <p>Vain tietokantaan erikseen hyväksytyt vaihesiirtymät sallitaan. Puuttuva siirtymä estetään.</p>
          {canUpdate &&
            opportunities.data
              .filter((item) => item.prospect_id === selected.id && item.assigned_to === context.userId)
              .map((item) => (
                <Form key={item.id} action="opportunity-update" prospect={selected.id}>
                  <input type="hidden" name="opportunity_id" value={item.id} />
                  <label className="block">
                    Mahdollisuuden nimi
                    <input className={field} name="title" defaultValue={item.title} required maxLength={200} />
                  </label>
                  <label className="block">
                    Vaihe
                    <select className={field} name="stage_id" defaultValue={item.stage_id}>
                      {stages.data.map((stage) => (
                        <option key={stage.id} value={stage.id}>
                          {stage.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    Seuraava toimenpide
                    <input
                      className={field}
                      name="next_action"
                      defaultValue={item.next_action}
                      required
                      maxLength={500}
                    />
                  </label>
                </Form>
              ))}
          <h3 className="font-semibold">Yrityksen tapahtuma- ja vaihehistoria (enintään 100)</h3>
          {events?.data?.length === 0 && <p>Ei tapahtumia uuden auditointiketjun ajalta.</p>}
          {events?.data?.map((event) => (
            <article className="rounded border p-3 break-words" key={event.id}>
              <time dateTime={event.occurred_at}>
                {new Date(event.occurred_at).toLocaleString("fi-FI", { timeZone: "Europe/Helsinki" })}
              </time>
              <p>Tekijätunniste: {event.actor_id ?? "Tietokantaoperaattori"}</p>
              <p>
                {eventLabels[event.resource] ?? "Tapahtuma"} · {event.operation === "INSERT" ? "Luotu" : "Päivitetty"}
              </p>
              <p>
                {JSON.stringify(event.old_state)} → {JSON.stringify(event.new_state)}
              </p>
            </article>
          ))}
        </section>
      )}
      <section className="space-y-2">
        <h2 className="font-semibold">Myyntimahdollisuudet (enintään 50)</h2>
        {opportunities.data.map((item) => (
          <article key={item.id} className="rounded border p-3">
            <h3>{item.title}</h3>
            <p>{stages.data.find((stage) => stage.id === item.stage_id)?.label ?? "Vaihe ei aktiivinen"}</p>
            <p>{item.next_action}</p>
          </article>
        ))}
      </section>
    </section>
  );
}
