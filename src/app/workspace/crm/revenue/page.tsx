import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { requirePermission } from "@/lib/auth/authorization.server";
import { workspaceContext } from "@/lib/workspace/server";

const criteria = [
  ["industry", "Toimiala"],
  ["region", "Alue"],
  ["employee_count", "Henkilöstömäärä"],
  ["project_value", "Projektikoko"],
  ["decision_maker", "Päätöksentekijä"],
] as const;
const field = "w-full rounded-md border bg-transparent p-2";
function Form({ action, prospect, children }: { action: string; prospect?: string; children: ReactNode }) {
  return (
    <form method="post" action="/workspace/crm/revenue/save" className="space-y-3 rounded-lg border p-4">
      <input type="hidden" name="action" value={action} />
      {prospect && <input type="hidden" name="prospect_id" value={prospect} />}
      {children}
      <button type="submit" className="rounded-md bg-[#C9282D] px-4 py-2 text-white">Tallenna</button>
    </form>
  );
}

export default async function RevenuePage({ searchParams }: { searchParams: Promise<{ saved?: string; id?: string }> }) {
  const params = await searchParams;
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const { client } = context;
  const org = context.active.id;
  const allowed = await requirePermission(client, org, "sales.read").then(() => true, () => false);
  if (!allowed) redirect("/403");
  const [canCreate, canReview] = await Promise.all([
    requirePermission(client, org, "sales.create").then(() => true, () => false),
    requirePermission(client, org, "management.write").then(() => true, () => false),
  ]);
  const [prospects, companies, opportunities, stages] = await Promise.all([
    client.from("prospects").select("id,company_id,next_action,assigned_to").eq("organization_id", org).order("updated_at", { ascending: false }).limit(50),
    client.from("crm_companies").select("id,name,status,icp_score,assigned_to").eq("organization_id", org).order("name").limit(200),
    client.from("sales_opportunities").select("id,title,stage_id,next_action").eq("organization_id", org).limit(50),
    client.from("sales_pipeline_stages").select("id,label").eq("organization_id", org).eq("active", true).order("position"),
  ]);
  if (prospects.error || companies.error || opportunities.error || stages.error) return <p role="alert">Myyntitietoja ei voitu ladata. Tarkista testiympäristön tietokanta.</p>;
  const selected = prospects.data.find((item) => item.id === params.id);
  const company = companies.data.find((item) => item.id === selected?.company_id);
  const evidence = selected ? await Promise.all([
    client.from("prospect_research").select("id,source_url,finding,created_at").eq("organization_id", org).eq("prospect_id", selected.id).order("created_at", { ascending: false }).limit(100),
    client.from("prospect_verifications").select("id,criterion,result,note,created_at").eq("organization_id", org).eq("prospect_id", selected.id).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(500),
    client.from("prospect_reviews").select("id,decision,reason,created_at").eq("organization_id", org).eq("prospect_id", selected.id).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(100),
  ]) : null;
  const evidenceError = evidence?.some((result) => result.error);
  const research = evidence?.[0].data ?? [];
  const verifications = evidence?.[1].data ?? [];
  const reviews = evidence?.[2].data ?? [];
  const confirmed = criteria.filter(([key]) => verifications.find((item) => item.criterion === key)?.result === "confirmed").length;
  const eligible = confirmed === 5 && company?.status === "OK" && company.icp_score === 100;
  const availableCompanies = companies.data.filter((item) => !prospects.data.some((p) => p.company_id === item.id));
  return (
    <main className="space-y-6 p-4">
      <h1 className="text-2xl font-semibold">Myynnin työtila</h1>
      {params.saved === "true" && <p role="status">Tallennuspyyntö käsitelty. Tarkista tallennettu tietue historiasta.</p>}
      {!canCreate && !canReview && <p>Vain luku: sinulla ei ole kirjoitusoikeuksia.</p>}
      {canCreate && availableCompanies.length > 0 && <Form action="prospect">
        <h2 className="font-semibold">Uusi prospekti</h2>
        <label className="block">Yritys<select className={field} name="company_id" required defaultValue=""><option value="" disabled>Valitse yritys</option>{availableCompanies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="block">Seuraava toimenpide<input className={field} name="next_action" maxLength={500} /></label>
      </Form>}
      <section className="space-y-2">
        <h2 className="font-semibold">Prospektit (enintään 50)</h2>
        {prospects.data.length === 0 && <p>Ei prospekteja.</p>}
        {prospects.data.map((item) => <a className="block rounded-md border p-3" key={item.id} href={"/workspace/crm/revenue?id=" + item.id}>{companies.data.find((c) => c.id === item.company_id)?.name ?? item.company_id ?? "Tunnistus avoinna"} — {item.next_action || "Ei seuraavaa toimenpidettä"}</a>)}
      </section>
      {selected && evidenceError && <p role="alert">Prospektin historiaa ei voitu ladata. Kirjoitustoiminnot estetty.</p>}
      {selected && !evidenceError && <section className="space-y-4">
        <h2 className="text-xl font-semibold">{company?.name ?? "Prospekti"}</h2>
        <p>CRM: {company?.status ?? "Tuntematon"} · ICP: {confirmed}/5 · CRM-pisteet: {company?.icp_score ?? "Ei tietoa"}</p>
        <h3 className="font-semibold">Tutkimus ja lähdehistoria</h3>
        {research.length === 0 && <p>Ei tutkimustietoja.</p>}
        {research.map((item) => <article key={item.id} className="break-all rounded border p-3"><p>{item.finding}</p><p>{item.source_url}</p><time>{item.created_at}</time></article>)}
        {canCreate && <Form action="research" prospect={selected.id}>
          <label className="block">Lähdeosoite<input className={field} type="url" name="source_url" required maxLength={2000} /></label>
          <label className="block">Havainto<textarea className={field} name="finding" required maxLength={2000} /></label>
        </Form>}
        <h3 className="font-semibold">ICP-varmennus</h3>
        {criteria.map(([key, label]) => <p key={key}>{label}: {verifications.find((item) => item.criterion === key)?.result ?? "Varmennus puuttuu"}</p>)}
        {canCreate && research.length > 0 && <Form action="verification" prospect={selected.id}>
          <label className="block">Kriteeri<select className={field} name="criterion">{criteria.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label className="block">Lähde<select className={field} name="research_id">{research.map((item) => <option key={item.id} value={item.id}>{item.finding.slice(0, 100)}</option>)}</select></label>
          <label className="block">Tulos<select className={field} name="result"><option value="unknown">Epäselvä</option><option value="confirmed">Vahvistettu</option><option value="rejected">Ei täyty</option></select></label>
          <label className="block">Perustelu<textarea className={field} name="note" required maxLength={1000} /></label>
        </Form>}
        <h3 className="font-semibold">Johdon hyväksyntä</h3>
        {reviews.map((item) => <p key={item.id}>{item.decision} — {item.reason} — {item.created_at}</p>)}
        {canReview && <Form action="review" prospect={selected.id}>
          <label className="block">Päätös<select className={field} name="decision"><option>EPÄSELVÄ</option><option>HOLD</option><option disabled={company?.status !== "ESTO"}>ESTO</option><option disabled={!eligible}>OK</option></select></label>
          <label className="block">Perustelu<textarea className={field} name="reason" required maxLength={1000} /></label>
        </Form>}
        <h3 className="font-semibold">Myyntimahdollisuus</h3>
        {canCreate && eligible && reviews[0]?.decision === "OK" && company?.assigned_to === context.userId && stages.data.length > 0 ? <Form action="opportunity" prospect={selected.id}>
          <label className="block">Nimi<input className={field} name="title" required maxLength={200} /></label>
          <label className="block">Myyntivaihe<select className={field} name="stage_id">{stages.data.map((stage) => <option key={stage.id} value={stage.id}>{stage.label}</option>)}</select></label>
          <label className="block">Arvioitu kuukausiarvo sentteinä (ALV 0 %)<input className={field} name="estimated_monthly_value_cents" type="number" min={0} max={1000000000} step={1} /></label>
          <label className="block">Seuraava toimenpide<input className={field} name="next_action" maxLength={500} /></label>
        </Form> : <p>Luonti edellyttää hyväksyntää, CRM-kelpoisuutta, omaa vastuuta, aktiivista vaihetta ja kirjoitusoikeutta.</p>}
      </section>}
      <section className="space-y-2"><h2 className="font-semibold">Myyntimahdollisuudet (enintään 50)</h2>{opportunities.data.map((item) => <article key={item.id} className="rounded border p-3"><h3>{item.title}</h3><p>{stages.data.find((stage) => stage.id === item.stage_id)?.label ?? "Vaihe ei aktiivinen"}</p><p>{item.next_action}</p></article>)}</section>
    </main>
  );
}
