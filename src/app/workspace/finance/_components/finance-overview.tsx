import type { FinanceOverview } from "@/lib/finance/overview";
import { dateTime, money } from "@/lib/workspace/sales-data";

export function FinanceOverviewPanel({ data }: { data: FinanceOverview | null }) {
  if (!data)
    return (
      <p role="alert" className="rounded-lg border p-4">
        Taloustietoja ei voitu ladata. Arvoja ei korvata nollilla.
      </p>
    );
  const { offers, contracts, stripe } = data;
  const cards = [
    {
      title: "Tarjouskanta",
      value: money(offers.net_cents),
      detail: `${offers.count} uusinta tarjousta avoimissa mahdollisuuksissa, joista ${offers.approved_count} sisäisesti hyväksyttyä. ALV 0 % · tilanne nyt.`,
      source: "GH OS · commercial_offers. Myyntipotentiaali, ei toteutunut myynti.",
    },
    {
      title: "Allekirjoitettu sopimuskanta",
      value: money(contracts.signed_net_cents),
      detail: `${contracts.signed_count} allekirjoitukseltaan varmennettua voimassa olevaa tai hyväksyttyä sopimusta, ALV 0 %. ${contracts.accepted_unsigned_count} hyväksyttyä/aktiivista sopimusta ilman allekirjoitustodennetta.`,
      source:
        "GH OS · varmennettu allekirjoitusevidenssi. Historiallista ulkopuolista sopimuskantaa ei ole varmennettu.",
    },
    {
      title: "Laskutettu myynti",
      value: stripe ? money(stripe.billed_gross_cents) : "Ei saatavilla",
      detail: stripe
        ? `${stripe.billed_count} Stripe-laskua, sis. ALV · ALV 0 % ${stripe.billed_net_cents === null ? "ei saatavilla" : money(stripe.billed_net_cents)}. Valittu ajanjakso laskun vahvistuspäivän mukaan.`
        : "Ei varmennettua laskusynkronointia.",
      source: "Stripe · vahvistetut laskut (ei luonnoksia eikä mitätöityjä).",
    },
    {
      title: "Maksetut laskut",
      value: stripe ? money(stripe.paid_cents) : "Ei saatavilla",
      detail: stripe
        ? `${stripe.paid_count} Stripe-laskua merkitty maksetuksi, laskun maksupäivä valitulla ajanjaksolla. Sis. ALV.`
        : "Ei varmennettua maksutilaa.",
      source: "Stripe · laskun paid-tila, ei pankkitili- tai kirjanpitotäsmäytys.",
    },
    {
      title: "Avoimet saatavat",
      value: stripe ? money(stripe.open_cents) : "Ei saatavilla",
      detail: stripe
        ? `${stripe.open_count} avointa Stripe-laskua, maksamaton loppusumma sis. ALV, viimeisimmän synkronoinnin hetkellä. ${stripe.uncollectible_count} perintäkelvottomaksi merkittyä laskua (${money(stripe.uncollectible_cents)}) erikseen.`
        : "Ei varmennettua avointen laskujen tietoa.",
      source: "Stripe · kaikkien avoimien laskujen jäljellä oleva summa, ei ajanjakson myynti.",
    },
  ];
  return (
    <div className="space-y-5">
      <p className="rounded-lg border p-4 text-sm">
        Tarjous- ja sopimuskanta ovat nykyhetken tilanne. Laskutus ja maksetut laskut lasketaan valitulta ajanjaksolta.
        Avoimet saatavat ovat viimeisimmän lähdehaun tilanne. Näitä lukuja ei lasketa yhteen liikevaihdoksi.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <dl key={card.title} className="space-y-2 rounded-lg border p-4">
            <dt className="font-semibold">{card.title}</dt>
            <dd className="text-2xl font-bold tabular-nums">{card.value}</dd>
            <dd className="text-sm">{card.detail}</dd>
            <dd className="text-muted-foreground text-xs">{card.source}</dd>
          </dl>
        ))}
      </div>
      <section className="space-y-2 rounded-lg border p-4">
        <h2 className="font-semibold">Tietolähteet ja kattavuus</h2>
        <p>
          Stripe-laskut · {stripe ? `viimeisin varmennettu haku ${dateTime(stripe.captured_at)}` : "Ei synkronointia"}.
        </p>
        {stripe && stripe.excluded_currency_count > 0 && (
          <p role="status">
            {stripe.excluded_currency_count} muuvaluuttaista laskua jätetty euromääräisistä summista pois.
          </p>
        )}
        <p>
          Netvisor ja pankkisuoritukset: ei varmennettua yhteyttä. Luvut kattavat vain Stripe-laskut, eivät koko
          GhoulHouse Oy:n laskutusta tai pankkitilin saldoa.
        </p>
        <p>
          <strong>Toteutunut kirjanpidon liikevaihto:</strong> ei saatavilla ilman kirjanpidon varmennettua lähdettä.
        </p>
      </section>
    </div>
  );
}
