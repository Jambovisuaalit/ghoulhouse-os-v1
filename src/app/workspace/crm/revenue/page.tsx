import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/authorization.server";
import { workspaceContext } from "@/lib/workspace/server";

export default async function RevenuePage() {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const { client } = context;
  const org = context.active.id;
  const allowed = await requirePermission(client, org, "sales.read").then(() => true, () => false);
  if (!allowed) redirect("/403");
  const [prospects, opportunities, stages] = await Promise.all([
    client.from("prospects").select("id,company_id,next_action,assigned_to").eq("organization_id", org).limit(50),
    client.from("sales_opportunities").select("id,title,stage_id,next_action").eq("organization_id", org).limit(50),
    client.from("sales_pipeline_stages").select("id,label").eq("organization_id", org).eq("active", true).order("position"),
  ]);
  if (prospects.error || opportunities.error || stages.error) {
    return <p role="alert">Myyntitietoja ei voitu ladata. Tarkista testiympäristön tietokanta.</p>;
  }
  return (
    <main className="space-y-6 p-4">
      <h1 className="text-2xl font-semibold">Myynnin työtila</h1>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Prospektit (enintään 50)</h2>
        {prospects.data.length === 0 && <p>Ei prospekteja.</p>}
        {prospects.data.map((item) => (
          <article key={item.id} className="rounded-lg border p-3">
            <p>{item.company_id ?? "Yrityksen tunnistus avoinna"}</p>
            <p>{item.next_action || "Seuraavaa toimenpidettä ei ole määritetty"}</p>
          </article>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Myyntimahdollisuudet (enintään 50)</h2>
        {opportunities.data.length === 0 && <p>Ei myyntimahdollisuuksia.</p>}
        {opportunities.data.map((item) => (
          <article key={item.id} className="rounded-lg border p-3">
            <h3 className="font-medium">{item.title}</h3>
            <p>{stages.data.find((stage) => stage.id === item.stage_id)?.label ?? "Vaihe ei aktiivinen"}</p>
            <p>{item.next_action}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
