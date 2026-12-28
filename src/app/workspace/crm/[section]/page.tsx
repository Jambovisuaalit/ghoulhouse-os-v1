import type { ReactNode } from "react";

import Link from "next/link";
import { redirect } from "next/navigation";

import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization.server";
import { loadCompanyOwnerLabels, loadCompanyRegistry } from "@/lib/crm/company-registry";
import { loadCompanyWork } from "@/lib/crm/company-work";
import {
  businessIdSchema,
  companyCardSchema,
  companySchema,
  contactSchema,
  historySchema,
  idSchema,
  reportSchema,
  statuses,
} from "@/lib/crm/production";
import { crmSections } from "@/lib/crm/registry";
import { workspaceContext } from "@/lib/workspace/server";

import { CompanyRegistry } from "../_components/company-registry";
import { CompanyWork } from "../_components/company-work";
import { CompanyCard, CompanyTable, CreateCompany } from "../_components/crm-views";
import { CsvImport } from "../_components/csv-import";

const PAGE_SIZE = 50;
const companyFields =
  "id,business_id,name,municipality,website_domain,industry,uusimaa,employees,projects_over_3000,decision_maker_verified,icp_score,status,status_evidence,assigned_to,next_action";
const contactFields = "id,company_id,name,title,email,phone";

export default async function CrmPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ id?: string; page?: string; q?: string; saved?: string; duplicate?: string; state?: string }>;
}) {
  const { section } = await params;
  const query = await searchParams;
  const current = crmSections.find(([id]) => id === section);
  if (!current && section !== "company") redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const client = context.client;
  const org = context.active.id;
  const userId = context.userId;
  const [read, create, update] = await Promise.all([
    requirePermission(client, org, "sales.read").then(
      () => true,
      () => false,
    ),
    requirePermission(client, org, "sales.create").then(
      () => true,
      () => false,
    ),
    requirePermission(client, org, "sales.update").then(
      () => true,
      () => false,
    ),
  ]);
  if (!read || ((section === "create" || section === "import") && !create)) redirect("/403");
  const page = Math.max(0, Math.min(10000, Number.parseInt(query.page ?? "0", 10) || 0));
  const state = z.enum(statuses).safeParse(query.state);
  const term = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const lower = page * PAGE_SIZE;
  const upper = lower + PAGE_SIZE - 1;
  let content: ReactNode;
  try {
    if (section === "create") {
      content = <CreateCompany />;
    } else if (section === "import") {
      content = <CsvImport />;
    } else if (section === "company") {
      const companyId = idSchema.parse(query.id);
      const [company, contacts, history] = await Promise.all([
        client
          .from("crm_companies")
          .select(`${companyFields},updated_at,customer_check,contact_check,marketing_check`)
          .eq("organization_id", org)
          .eq("id", companyId)
          .single(),
        client
          .from("crm_contacts")
          .select(contactFields, { count: "exact" })
          .eq("organization_id", org)
          .eq("company_id", companyId)
          .order("name")
          .order("id")
          .limit(100),
        client
          .from("crm_contact_history")
          .select("id,kind,channel,note,occurred_at", { count: "exact" })
          .eq("organization_id", org)
          .eq("company_id", companyId)
          .order("occurred_at", { ascending: false })
          .order("id")
          .limit(50),
      ]);
      if (company.error) throw new Error("Data unavailable");
      const details = companyCardSchema.parse(company.data);
      const [ready, reviewAllowed, owner, work] = await Promise.all([
        client.rpc("gh_crm_ready", { p_org: org, p_company: companyId }),
        requirePermission(client, org, "management.write").then(
          () => true,
          () => false,
        ),
        loadCompanyOwnerLabels(client, org, details.assigned_to ? [companyId] : []),
        loadCompanyWork(client, org, companyId),
      ]);
      const contactRows = z.array(contactSchema).safeParse(contacts.data);
      const historyRows = z.array(historySchema).safeParse(history.data);
      content = (
        <CompanyCard
          company={details}
          ownerName={owner.names.get(companyId) ?? null}
          contacts={!contacts.error && contactRows.success ? contactRows.data : null}
          contactCount={contacts.count}
          history={!history.error && historyRows.success ? historyRows.data : null}
          historyCount={history.count}
          userId={userId}
          create={create}
          update={update}
          contactReady={ready.error || typeof ready.data !== "boolean" ? null : ready.data}
          canReview={reviewAllowed}
          work={<CompanyWork data={work} />}
        />
      );
    } else if (section === "research" || section === "suppression") {
      const result = await client
        .from("crm_intake_records")
        .select("id,name,business_id,domain,review_status,linked_company_id", { count: "exact" })
        .eq("organization_id", org)
        .eq("source_kind", section === "research" ? "prospect" : "suppression")
        .order("name")
        .order("id")
        .range(lower, upper);
      if (result.error || result.count === null) throw new Error("Data unavailable");
      const records = z
        .array(
          z.object({
            id: idSchema,
            name: z.string(),
            business_id: z.string().nullable(),
            domain: z.string(),
            review_status: z.enum(["EPÄSELVÄ", "HOLD", "ESTO"]),
            linked_company_id: idSchema.nullable(),
          }),
        )
        .parse(result.data);
      content = (
        <div className="space-y-3">
          <p>
            {section === "research"
              ? "Tuotujen prospektien lähdetiedot. Tutki ja varmista Y-tunnus ennen yrityskortin luomista."
              : "Operatiiviset estot ja ratkaisemattomat tarkistukset. Ei kontaktointia ennen ylläpidon varmennusta."}
          </p>
          <p>{result.count} lähderiviä (ei kontaktointilupaa)</p>
          {records.map((record) => (
            <article key={record.id} className="rounded-lg border p-3">
              <h2 className="font-medium">{record.name}</h2>
              <p>
                {record.business_id ?? "Y-tunnus puuttuu"} · {record.domain || "Verkkotunnus puuttuu"} ·{" "}
                {record.review_status}
              </p>
              {record.linked_company_id ? (
                <Link className="underline" href={`/workspace/crm/company?id=${record.linked_company_id}`}>
                  Asiakaskortti
                </Link>
              ) : (
                <p className="text-sm">Tunnistus avoinna</p>
              )}
            </article>
          ))}
          <Pagination section={section} page={page} count={result.count} term="" />
        </div>
      );
    } else if (section === "duplicates") {
      const reports = await client
        .from("crm_import_reports")
        .select("id,created_at,inserted_count,duplicate_ids")
        .eq("organization_id", org)
        .order("created_at", { ascending: false })
        .limit(20);
      if (reports.error) throw new Error("Data unavailable");
      const rows = z.array(reportSchema).parse(reports.data);
      content = (
        <div className="space-y-3">
          <p>
            Y-tunnus on yksilöllinen organisaatiossa. Tuonti ei koskaan korvaa olemassa olevaa yritystä tai sen
            markkinointikieltoa.
          </p>
          {rows.length === 0 && <p>Ei tuontiraportteja.</p>}
          {rows.map((report) => (
            <article key={report.id} className="rounded-lg border p-4">
              <h2 className="font-semibold">
                {new Date(report.created_at).toLocaleString("fi-FI", { timeZone: "Europe/Helsinki" })}
              </h2>
              <p>
                Lisätty {report.inserted_count} · ohitettu {report.duplicate_ids.length}
              </p>
              <p>
                {report.duplicate_ids.length ? `Duplikaatit: ${report.duplicate_ids.join(", ")}` : "Ei duplikaatteja."}
              </p>
            </article>
          ))}
        </div>
      );
    } else if (section === "contacts") {
      const result = await client
        .from("crm_contacts")
        .select(contactFields, { count: "exact" })
        .eq("organization_id", org)
        .order("name")
        .order("id")
        .range(lower, upper);
      if (result.error || result.count === null) throw new Error("Data unavailable");
      // Revenue Engine adds a second relationship through company_contacts. An
      // implicit PostgREST embed returns HTTP 300 on the deployed schema.
      // Resolve canonical primary companies explicitly, within the same tenant.
      const rows = z.array(contactSchema).parse(result.data);
      const companyIds = [...new Set(rows.map((contact) => contact.company_id))];
      const companies = new Map<string, { name: string; status: string }>();
      if (companyIds.length > 0) {
        const parents = await client
          .from("crm_companies")
          .select("id,name,status")
          .eq("organization_id", org)
          .in("id", companyIds);
        if (parents.error) throw new Error("Data unavailable");
        const parentRows = z
          .array(z.object({ id: idSchema, name: z.string(), status: z.enum(statuses) }))
          .parse(parents.data);
        for (const company of parentRows) {
          companies.set(company.id, company);
        }
      }
      const contacts = rows.map((contact) => {
        const company = companies.get(contact.company_id);
        if (!company) throw new Error("Data unavailable");
        return { ...contact, crm_companies: company };
      });
      content = (
        <div className="space-y-3">
          <p>{result.count} yhteyshenkilöä</p>
          {contacts.length === 0 && <p>Ei yhteyshenkilöitä.</p>}
          {contacts.map((contact) => (
            <article key={contact.id} className="rounded-lg border p-3">
              <Link className="font-medium underline" href={`/workspace/crm/company?id=${contact.company_id}`}>
                {contact.name} · {contact.crm_companies.name}
              </Link>
              <p>
                {contact.title} · {contact.email || "Ei sähköpostia"} · {contact.phone || "Ei puhelinta"}
              </p>
              <p>Kontaktointitila: {contact.crm_companies.status}</p>
            </article>
          ))}
          <Pagination section={section} page={page} count={result.count} term="" />
        </div>
      );
    } else if (section === "companies") {
      const filter = { page, term, state: state.success ? state.data : undefined };
      content = <CompanyRegistry data={await loadCompanyRegistry(client, org, filter)} filter={filter} />;
    } else if (section === "overview") {
      const base = () =>
        client.from("crm_companies").select("id", { count: "exact", head: true }).eq("organization_id", org);
      const stats = await Promise.all([
        base(),
        base().eq("icp_score", 100),
        client
          .from("crm_contactable_companies")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", org)
          .eq("assigned_to", userId),
        base().eq("status", "EPÄSELVÄ"),
        base().eq("status", "ESTO"),
        client.from("crm_contacts").select("id", { count: "exact", head: true }).eq("organization_id", org),
      ]);
      if (stats.some((stat) => stat.error || stat.count === null)) throw new Error("Data unavailable");
      const labels = [
        "Yrityksiä",
        "ICP 100/100",
        "Oma aktiivinen myyntijono",
        "Tutkimusta odottavat",
        "Markkinointikiellot",
        "Yhteyshenkilöt",
      ];
      content = (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {stats.map((stat, index) => (
            <dl key={labels[index]} className="rounded-lg border p-4">
              <dt>{labels[index]}</dt>
              <dd className="mt-2 text-2xl font-semibold">{stat.count}</dd>
            </dl>
          ))}
          <Link href="/workspace/crm/queue" className="min-h-11 rounded-md border p-3 font-medium underline">
            Avaa myyntijono
          </Link>
        </div>
      );
    } else {
      let request = client
        .from(section === "queue" ? "crm_contactable_companies" : "crm_companies")
        .select(companyFields, { count: "exact" })
        .eq("organization_id", org);
      if (section === "queue") request = request.eq("assigned_to", userId).eq("status", "OK").eq("icp_score", 100);
      if (state.success) request = request.eq("status", state.data);
      if (term)
        request = /^\d[\d-]*$/.test(term)
          ? request.ilike(
              "business_id",
              `${businessIdSchema.safeParse(term).success ? businessIdSchema.parse(term) : term}%`,
            )
          : request.ilike("name", `%${term.replace(/[%_\\]/g, "")}%`);
      const waiting =
        section === "queue"
          ? await client
              .from("crm_noncontactable_companies")
              .select(companyFields, { count: "exact" })
              .eq("organization_id", org)
              .eq("assigned_to", userId)
              .neq("status", "ESTO")
              .order("name")
              .limit(50)
          : null;
      if (waiting?.error) throw new Error("Data unavailable");
      const result = await request
        .order("icp_score", { ascending: false })
        .order("name")
        .order("id")
        .range(lower, upper);
      if (result.error || result.count === null) throw new Error("Data unavailable");
      content = (
        <div className="space-y-4">
          {section === "queue" && (
            <p>
              Oma aktiivinen jono: vain itselle varatut, ajantasaisesti johdon hyväksymät ja kaikista estotarkistuksista
              vapaat yritykset. Varaa yrityksiä yritysrekisteristä.
            </p>
          )}
          <form method="get" className="flex flex-wrap items-end gap-2">
            <label className="block">
              Hae nimellä tai Y-tunnuksella
              <input
                name="q"
                defaultValue={term}
                maxLength={100}
                className="bg-background block min-h-11 rounded-md border px-3"
              />
            </label>
            <label>
              Tila
              <select
                className="bg-background min-h-11 rounded-md border px-3"
                name="state"
                defaultValue={state.success ? state.data : ""}
              >
                <option value="">Kaikki</option>
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="min-h-11 rounded-md border px-3">
              Hae
            </button>
          </form>
          <p>{result.count} yritystä</p>
          <CompanyTable companies={z.array(companySchema).parse(result.data)} userId={userId} />
          <Pagination
            section={section}
            page={page}
            count={result.count}
            term={term}
            state={state.success ? state.data : ""}
          />
          {waiting && (
            <section className="space-y-3">
              <h2 className="font-semibold">Omat tutkimus- ja seurantatehtävät ({waiting.count})</h2>
              <p>
                Ei vielä kontaktointikelpoisia. Tarkista historia ja seuraava toimenpide ennen uutta yhteydenottoa.
                Enintään 50 yritystä.
              </p>
              <CompanyTable companies={z.array(companySchema).parse(waiting.data)} userId={userId} />
            </section>
          )}
        </div>
      );
    }
  } catch {
    content = (
      <p role="alert" className="rounded-lg border p-4">
        Tietoja ei voitu ladata. Tarkista käyttöoikeus tai yritä uudelleen myöhemmin.
      </p>
    );
  }
  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{current?.[1] ?? "Asiakaskortti"}</h1>
      <nav aria-label="CRM" className="flex flex-wrap gap-3">
        {crmSections
          .filter(([id]) => {
            if (create) return true;
            return id !== "create" && id !== "import";
          })
          .map(([id, label]) => (
            <Link
              key={id}
              aria-current={section === id ? "page" : undefined}
              className="inline-flex min-h-11 items-center underline"
              href={`/workspace/crm/${id}`}
            >
              {label}
            </Link>
          ))}
      </nav>
      {query.saved === "true" && <p role="status">Tallennus vahvistettu.</p>}
      {query.duplicate === "true" && <p role="alert">Y-tunnus löytyy jo rekisteristä. Avaa olemassa oleva yritys.</p>}
      {content}
    </section>
  );
}

function Pagination({
  section,
  page,
  count,
  term,
  state = "",
}: {
  section: string;
  page: number;
  count: number;
  term: string;
  state?: string;
}) {
  const href = (target: number) =>
    `/workspace/crm/${section}?${new URLSearchParams({ page: String(target), q: term, state })}`;
  return (
    <nav aria-label="Sivutus" className="flex items-center gap-4">
      {page > 0 && (
        <Link className="underline" href={href(page - 1)}>
          Edellinen
        </Link>
      )}
      <span>Sivu {page + 1}</span>
      {(page + 1) * PAGE_SIZE < count && (
        <Link className="underline" href={href(page + 1)}>
          Seuraava
        </Link>
      )}
    </nav>
  );
}
