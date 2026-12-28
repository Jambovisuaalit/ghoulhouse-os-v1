import type { ReactNode } from "react";

import Link from "next/link";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { registryPage } from "@/lib/crm/company-registry";
import { contactStateLabels } from "@/lib/crm/presentation";
import { dateTime } from "@/lib/workspace/sales-data";
export async function SuppressionRegister({
  client,
  org,
  page,
  review,
}: {
  client: SupabaseClient;
  org: string;
  page: number;
  review: boolean;
}) {
  const [canonical, source] = await Promise.all([
    client.from("suppression_list").select("id", { count: "exact", head: true }).eq("organization_id", org),
    client
      .from("crm_intake_records")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", org)
      .eq("source_kind", "suppression"),
  ]);
  if (canonical.error || source.error || canonical.count === null || source.count === null)
    throw new Error("Suppression data unavailable");
  const count = review ? source.count : canonical.count,
    paging = registryPage(page, count);
  const href = (p: number, mode = review) =>
    `/workspace/crm/suppression?${new URLSearchParams({ page: String(p), view: mode ? "review" : "confirmed" })}`;
  let content: ReactNode;
  if (review) {
    const result = await client
      .from("crm_intake_records")
      .select("id,name,business_id,domain,review_status,linked_company_id,created_at")
      .eq("organization_id", org)
      .eq("source_kind", "suppression")
      .order("review_status")
      .order("name")
      .order("id")
      .range(paging.from, paging.to);
    if (result.error) throw new Error("Review sources unavailable");
    const rows = z
      .array(
        z.object({
          id: z.uuid(),
          name: z.string(),
          business_id: z.string().nullable(),
          domain: z.string(),
          review_status: z.enum(["ESTO", "HOLD", "EPÄSELVÄ"]),
          linked_company_id: z.uuid().nullable(),
          created_at: z.string(),
        }),
      )
      .parse(result.data);
    content = (
      <div className="space-y-2">
        {rows.map((row) => (
          <article key={row.id} className="rounded-lg border p-3">
            <p className="font-medium">
              {row.name} · {contactStateLabels[row.review_status]}
            </p>
            <p>
              {row.business_id ?? "Y-tunnus vahvistamatta"} · {row.domain || "Verkkotunnus vahvistamatta"}
            </p>
            {row.linked_company_id ? (
              <Link className="underline" href={`/workspace/crm/company?id=${row.linked_company_id}`}>
                Yrityskortti
              </Link>
            ) : (
              <p>Identiteetti avoinna: ei kylmäkontaktointia.</p>
            )}
          </article>
        ))}
      </div>
    );
  } else {
    const result = await client
      .from("suppression_list")
      .select("id,company_id,reason,created_at")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .order("id")
      .range(paging.from, paging.to);
    if (result.error) throw new Error("Suppression data unavailable");
    const rows = z
      .array(z.object({ id: z.uuid(), company_id: z.uuid(), reason: z.string(), created_at: z.string() }))
      .parse(result.data);
    const companies = rows.length
      ? await client
          .from("crm_companies")
          .select("id,name,business_id,status")
          .eq("organization_id", org)
          .in(
            "id",
            rows.map((row) => row.company_id),
          )
      : null;
    if (companies?.error) throw new Error("Suppressed companies unavailable");
    const names = new Map(
      z
        .array(z.object({ id: z.uuid(), name: z.string(), business_id: z.string(), status: z.string() }))
        .parse(companies?.data ?? [])
        .map((row) => [row.id, row]),
    );
    content = (
      <div className="space-y-2">
        {rows.map((row) => (
          <article key={row.id} className="rounded-lg border p-3">
            <Link className="font-medium underline" href={`/workspace/crm/company?id=${row.company_id}`}>
              {names.get(row.company_id)?.name ?? "Yritystieto ei saatavilla"}
            </Link>
            <p>{names.get(row.company_id)?.business_id ?? ""} · ESTO</p>
            <p className="whitespace-pre-wrap">{row.reason}</p>
            <p className="text-muted-foreground text-xs">Tallennettu {dateTime(row.created_at)}</p>
          </article>
        ))}
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <dl className="rounded-lg border p-4">
          <dt>Yrityskohtaiset estot</dt>
          <dd className="text-2xl font-semibold">{canonical.count}</dd>
        </dl>
        <dl className="rounded-lg border p-4">
          <dt>Estojen ja historian lähdelukot</dt>
          <dd className="text-2xl font-semibold">{source.count}</dd>
        </dl>
      </div>
      <p>
        ESTO ei aina tarkoita asiakkaan markkinointikieltoa. Tarkista syy; asiakkuudet ja avoin historia eivät kuulu
        kylmämyyntiin. Lähdelukko ei ole uusi hyväksyntä.
      </p>
      <nav aria-label="Estorekisterin näkymät" className="flex gap-4">
        <Link className="underline" aria-current={!review ? "page" : undefined} href={href(0, false)}>
          Yrityskohtaiset estot
        </Link>
        <Link className="underline" aria-current={review ? "page" : undefined} href={href(0, true)}>
          Lähdelukot ja tunnistamattomat
        </Link>
      </nav>
      {count === 0 ? <p>Ei tallennettuja tietueita.</p> : content}
      <nav aria-label="Estorekisterin sivutus" className="flex gap-4">
        {paging.page > 0 && (
          <Link className="underline" href={href(paging.page - 1)}>
            Edellinen
          </Link>
        )}
        <span>
          Sivu {paging.page + 1} / {paging.pages}
        </span>
        {paging.page + 1 < paging.pages && (
          <Link className="underline" href={href(paging.page + 1)}>
            Seuraava
          </Link>
        )}
      </nav>
    </div>
  );
}
