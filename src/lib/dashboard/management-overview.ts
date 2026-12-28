import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requirePermission } from "@/lib/auth/authorization";
import { loadFinanceOverview } from "@/lib/finance/overview";

import { helsinkiDay } from "./role-home";

export type ManagementMetric = {
  id: string;
  label: string;
  value: number | null;
  unit: "count" | "eur";
  source: string;
  detail: string;
  readAt: string | null;
  sourceAt?: string;
};

export function managementMonth(now: Date) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Europe/Helsinki",
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value) - 1;
  return {
    start: helsinkiDay(new Date(Date.UTC(year, month, 1, 12))).start,
    end: helsinkiDay(new Date(Date.UTC(year, month + 1, 1, 12))).start,
  };
}

type CountResponse = { data: unknown; error: unknown; count: number | null };
const scopeRow = z.object({ id: z.uuid(), organization_id: z.uuid() });
// A one-row exact-count query: validate the count and response instead of assuming an empty/error means zero.
async function exactCount(query: PromiseLike<CountResponse>, org: string): Promise<number | null> {
  try {
    const result = await query;
    if (result.error || result.count === null || !Number.isSafeInteger(result.count) || result.count < 0) return null;
    const rows = z.array(scopeRow).parse(result.data);
    if (rows.length !== Math.min(result.count, 1) || rows.some((row) => row.organization_id !== org)) return null;
    return result.count;
  } catch {
    return null;
  }
}

// Request-scoped user client only. No privileged data access, persistent cache or fabricated source values.
export async function loadManagementOverview(client: SupabaseClient, org: string, userId: string, now = new Date()) {
  const can = async (permission: "management.read" | "sales.read") => {
    try {
      return (await requirePermission(client, org, permission)).userId === userId;
    } catch {
      return false;
    }
  };
  if (!(await can("management.read"))) return null;
  const salesAllowed = await can("sales.read");
  const period = managementMonth(now);
  const read = () => new Date().toISOString();
  const salesMetric = async (
    id: string,
    label: string,
    source: string,
    detail: string,
    load: () => Promise<number | null>,
  ): Promise<ManagementMetric> => {
    const value = salesAllowed ? await load() : null;
    return {
      id,
      label,
      unit: "count",
      value,
      source,
      detail: salesAllowed
        ? `${detail}${value === null ? " Lähdehakua ei voitu varmentaa." : ""}`
        : "Myyntitietojen lukuoikeus puuttuu tai sitä ei voitu varmentaa.",
      readAt: value === null ? null : read(),
    };
  };
  const [ready, contacts, won, finance] = await Promise.all([
    salesMetric(
      "ready",
      "Kontaktointikelpoiset prospektit",
      "Supabase · crm_contactable_companies",
      "Nykyhetken kelpoisuusnäkymän yritykset; ei kaikkien prospektien määrä.",
      () =>
        exactCount(
          client
            .from("crm_contactable_companies")
            .select("id,organization_id", { count: "exact" })
            .eq("organization_id", org)
            .limit(1),
          org,
        ),
    ),
    salesMetric(
      "contacts",
      "Yhteydenotot tässä kuussa",
      "Supabase · crm_contact_history",
      "Kirjatut yhteydenotto- ja seurantatapahtumat Suomen kalenterikuukaudelta lukuhetkeen; ei yksilöllisten yritysten tai tavoitettujen määrä.",
      () =>
        exactCount(
          client
            .from("crm_contact_history")
            .select("id,organization_id", { count: "exact" })
            .eq("organization_id", org)
            .in("kind", ["contact", "followup"])
            .gte("occurred_at", period.start)
            .lt("occurred_at", now.toISOString())
            .limit(1),
          org,
        ),
    ),
    salesMetric(
      "won",
      "Voitetut kaupat",
      "Supabase · sales_opportunities + sales_pipeline_stages.outcome",
      "Tällä hetkellä voitetuksi luokitellussa vaiheessa; ei asiakkaan hyväksynnän, laskutuksen tai maksun varmennus.",
      async () => {
        try {
          const result = await client
            .from("sales_pipeline_stages")
            .select("id,organization_id,outcome", { count: "exact" })
            .eq("organization_id", org)
            .eq("outcome", "won")
            .order("id")
            .limit(500);
          const rows = z.array(scopeRow.extend({ outcome: z.literal("won") })).parse(result.data);
          if (
            result.error ||
            result.count === null ||
            result.count !== rows.length ||
            rows.some((row) => row.organization_id !== org) ||
            new Set(rows.map((row) => row.id)).size !== rows.length
          )
            return null;
          if (!rows.length) return 0;
          return exactCount(
            client
              .from("sales_opportunities")
              .select("id,organization_id", { count: "exact" })
              .eq("organization_id", org)
              .in(
                "stage_id",
                rows.map((row) => row.id),
              )
              .limit(1),
            org,
          );
        } catch {
          return null;
        }
      },
    ),
    loadFinanceOverview(client, org, "month").then(
      (data) => ({ data, readAt: read() }),
      () => null,
    ),
  ]);
  const financeFailure = finance ? "" : " Koontia ei voitu ladata tai varmentaa.";
  const metrics: ManagementMetric[] = [
    ready,
    contacts,
    {
      id: "discovery",
      label: "Toteutuneet tarvekartoitukset",
      value: null,
      unit: "count",
      readAt: null,
      source: "Ei kytkettyä toteutuneiden kartoitusten lähdettä",
      detail: "Sovittu tapaaminen tai myyntivaihe ei osoita tehtyä tarvekartoitusta.",
    },
    {
      id: "offers",
      label: "Avoimet tarjoukset",
      value: finance?.data.offers.count ?? null,
      unit: "count",
      source: "Supabase · gh_finance_overview / commercial_offers",
      readAt: finance?.readAt ?? null,
      detail: `Uusin tarjousversio avoimissa mahdollisuuksissa ilman hyväksyttyä sopimusta. Ei toimitettujen tarjousten määrä.${financeFailure}`,
    },
    won,
    {
      id: "contracts",
      label: "Allekirjoitettu sopimuskanta",
      value: finance?.data.contracts.signed_net_cents ?? null,
      unit: "eur",
      source: "Supabase · gh_finance_overview / commercial_contract_signatures",
      readAt: finance?.readAt ?? null,
      detail: `Varmennetusti allekirjoitettujen hyväksyttyjen tai aktiivisten sopimusten tarjousarvo, ALV 0 %. Ei maksua tai koko ulkoista sopimuskantaa.${financeFailure}`,
    },
    {
      id: "cash",
      label: "Kassatilanne",
      value: null,
      unit: "eur",
      readAt: null,
      source: "Ei varmennettua pankki- tai kassasaldon lähdettä",
      detail: "Tarjouksia, sopimuskantaa tai maksettuja Stripe-laskuja ei tulkita pankkitilin saldoksi.",
    },
    {
      id: "paid",
      label: "Stripe-laskut merkitty maksetuksi (EUR)",
      value: finance?.data.stripe?.paid_cents ?? null,
      unit: "eur",
      source: "Stripe-laskusnapshot · gh_finance_overview",
      readAt: finance?.data.stripe ? finance.readAt : null,
      sourceAt: finance?.data.stripe?.captured_at,
      detail: finance?.data.stripe
        ? `Euromääräiset laskut lähteen maksupäivän mukaiselta kuluvalta kuukaudelta, sis. ALV. Ei kassasaldo, pankkitäsmäytys tai kirjanpidon liikevaihto. ${finance.data.stripe.excluded_currency_count} muun valuutan laskua rajattu pois.`
        : "Varmennettua laskusnapshotia ei ole saatavilla. Maksutilaa ei korvata nollalla.",
    },
  ];
  return { period, metrics };
}
