import type { ReactNode } from "react";

import Link from "next/link";
import { redirect } from "next/navigation";

import { z } from "zod";

import { Feedback, KpiCard, PageHeader, ViewState } from "@/components/ghoulhouse/patterns";
import { requirePermission } from "@/lib/auth/authorization.server";
import { loadCompanyOwnerLabels, loadCompanyRegistry } from "@/lib/crm/company-registry";
import { loadCompanyWork } from "@/lib/crm/company-work";
import { loadPersonalQueue } from "@/lib/crm/personal-queue";
import {
  companyCardSchema,
  contactSchema,
  historySchema,
  idSchema,
  reportSchema,
  statuses,
} from "@/lib/crm/production";
import { crmSections } from "@/lib/crm/registry";
import { ownProfile } from "@/lib/workspace/context";
import { workspaceContext } from "@/lib/workspace/server";

import { CompanyRegistry } from "../_components/company-registry";
import { CompanyWork } from "../_components/company-work";
import { CompanyCard, CreateCompany } from "../_components/crm-views";
import { CsvImport } from "../_components/csv-import";
import { PersonalQueue } from "../_components/personal-queue";
import { SuppressionRegister } from "../_components/suppression-register";

const PAGE_SIZE = 50;
const companyFields =
  "id,business_id,name,municipality,website_domain,industry,uusimaa,employees,projects_over_3000,decision_maker_verified,icp_score,status,status_evidence,assigned_to,next_action";
const contactFields = "id,company_id,name,title,email,phone";

export default async function CrmPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{
    id?: string;
    page?: string;
    q?: string;
    saved?: string;
    duplicate?: string;
    state?: string;
    view?: string;
  }>;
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
      const [ready, reviewAllowed, owner, work, activeOpportunity] = await Promise.all([
        client
          .from("crm_contactable_companies")
          .select("id")
          .eq("organization_id", org)
          .eq("id", companyId)
          .maybeSingle(),
        requirePermission(client, org, "management.write").then(
          () => true,
          () => false,
        ),
        loadCompanyOwnerLabels(client, org, details.assigned_to ? [companyId] : []),
        loadCompanyWork(client, org, companyId),
        create
          ? client
              .from("crm_active_opportunities")
              .select("id")
              .eq("organization_id", org)
              .eq("company_id", companyId)
              .eq("assigned_to", userId)
              .order("id")
              .limit(1)
              .maybeSingle()
          : null,
      ]);
      const contactRows = z.array(contactSchema).safeParse(contacts.data);
      const historyRows = z.array(historySchema).safeParse(history.data);
      content = (
        <CompanyCard
          company={details}
          activeOpportunityId={!activeOpportunity?.error ? (activeOpportunity?.data?.id ?? null) : null}
          prospectId={work.prospectId ?? null}
          ownerName={owner.names.get(companyId) ?? null}
          contacts={!contacts.error && contactRows.success ? contactRows.data : null}
          contactCount={contacts.count}
          history={!history.error && historyRows.success ? historyRows.data : null}
          historyCount={history.count}
          userId={userId}
          create={create}
          update={update}
          contactReady={ready.error ? null : ready.data?.id === companyId}
          canReview={reviewAllowed}
          work={<CompanyWork data={work} />}
          opportunityOptions={work.opportunities?.rows.map((row) => ({ id: row.id, title: row.title })) ?? []}
        />
      );
    } else if (section === "suppression") {
      content = await SuppressionRegister({ client, org, page, review: query.view === "review" });
    } else if (section === "queue") {
      const [personal, profile] = await Promise.all([
        loadPersonalQueue(client, org, userId, page),
        ownProfile(client, userId).catch(() => null),
      ]);
      content = <PersonalQueue data={personal} displayName={profile?.display_name ?? null} />;
    } else if (section === "research") {
      const result = await client
        .from("crm_intake_records")
        .select("id,name,business_id,domain,review_status,linked_company_id", { count: "exact" })
        .eq("organization_id", org)
        .eq("source_kind", "prospect")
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
          <p>Tuotujen prospektien lähdetiedot. Tutki ja varmista Y-tunnus ennen yrityskortin luomista.</p>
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
        "Myyntiprofiili 100/100",
        "Oma aktiivinen myyntijono",
        "Tutkimusta odottavat",
        "Kontaktointi estetty",
        "Yhteyshenkilöt",
      ];
      content = (
        <div className="space-y-4">
          <section className="gh-crm-start" aria-label="Aloita työskentely">
            <div>
              <p className="gh-eyebrow">Seuraava askel</p>
              <h2>Yritykset ja myynti</h2>
              <p>Varmennettu jono kertoo, mihin voit olla yhteydessä. Tarkista muut kohteet ennen kontaktointia.</p>
            </div>
            <div className="gh-crm-actions">
              <Link href="/workspace/crm/queue" className="gh-primary-action">
                Avaa myyntijono
              </Link>
              <Link href="/workspace/tasks" className="gh-secondary-action">
                Omat tehtävät
              </Link>
            </div>
          </section>
          <div className="gh-stat-grid">
            {stats.map((stat, index) => (
              <KpiCard key={labels[index]} label={labels[index]} value={stat.count} />
            ))}
          </div>
        </div>
      );
    } else {
      content = <p role="alert">Näkymä ei ole käytössä.</p>;
    }
  } catch {
    content = (
      <ViewState
        kind="error"
        title="Tietoja ei voitu ladata"
        description="Tarkista käyttöoikeus tai yritä uudelleen myöhemmin."
        action={
          <a
            href={
              section === "company" && typeof query.id === "string"
                ? `/workspace/crm/company?${new URLSearchParams({ id: query.id })}`
                : `/workspace/crm/${section}`
            }
            className="inline-flex min-h-11 items-center underline"
          >
            Yritä uudelleen
          </a>
        }
      />
    );
  }
  return (
    <section className="space-y-5">
      <PageHeader
        title={current?.[1] ?? "Yrityskortti"}
        action={
          create && ["overview", "companies"].includes(section) ? (
            <Link className="gh-primary-action" href="/workspace/crm/create">
              + Uusi yritys
            </Link>
          ) : undefined
        }
      />
      <nav aria-label="CRM" className="gh-crm-nav">
        {crmSections
          .filter(([id]) => ["overview", "companies", "contacts"].includes(id))
          .map(([id, label]) => (
            <Link key={id} href={`/workspace/crm/${id}`} aria-current={section === id ? "page" : undefined}>
              {id === "overview" ? "Yhteenveto" : id === "companies" ? "Yritykset" : label}
            </Link>
          ))}
        <details className="gh-crm-more">
          <summary>Lisää</summary>
          <div>
            {crmSections
              .filter(
                ([id]) =>
                  !["overview", "companies", "contacts"].includes(id) &&
                  (create ? true : !["create", "import"].includes(id)),
              )
              .map(([id, label]) => (
                <Link key={id} href={`/workspace/crm/${id}`} aria-current={section === id ? "page" : undefined}>
                  {label}
                </Link>
              ))}
          </div>
        </details>
      </nav>
      {query.saved === "true" && <Feedback kind="success">Tallennus vahvistettu.</Feedback>}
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
