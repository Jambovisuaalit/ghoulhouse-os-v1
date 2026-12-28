import Link from "next/link";
import { requirePermission } from "@/lib/auth/authorization.server";
import { workspaceContext } from "@/lib/workspace/server";
import { Breadcrumb, WorkspaceFailure } from "../context-view";

export default async function ContentWorkspacePage() {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) return <WorkspaceFailure />;
  const allowed = await requirePermission(context.client, context.active.id, "management.read").then(() => true, () => false);
  if (!allowed) return <WorkspaceFailure />;
  const sections = [
    ["Strategia", "Määrittele asiakkaan tavoitteet, kohderyhmä ja sisältöteemat."],
    ["Julkaisukalenteri", "Suunnittele julkaisut ja määräajat."],
    ["AI-sisältöavustaja", "Valmistele sisältöideoita ja kuvatekstejä."],
    ["Materiaalit", "Kokoa brändiohjeet ja hyväksytyt kuvat."],
    ["Hyväksynnät", "Varmista asiakkaan hyväksyntä ennen julkaisua."],
    ["Raportointi", "Seuraa toteutuneita julkaisuja ja tuloksia."],
  ];
  return (
    <main className="space-y-6">
      <Breadcrumb current="Sisältöstudio" />
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">Sisältöstudio</h1>
        <p>{context.active.name} – sisältöjen suunnittelu ja tuotanto.</p>
      </header>
      <section className="rounded-lg border p-4">
        <h2 className="font-semibold">Aloita asiakkuudesta</h2>
        <p className="mt-2 text-sm">Valitse asiakas ja tarkista sovitut palvelut.</p>
        <Link className="mt-3 inline-block underline" href="/workspace/accounts/customers">Aktiiviset asiakkaat</Link>
      </section>
      <section aria-label="Suunnitellut työkalut" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map(([title, description]) => (
          <article key={title} className="space-y-2 rounded-lg border p-4">
            <h2 className="font-semibold">{title}</h2>
            <p className="text-sm">{description}</p>
            <p className="text-xs">Ei vielä käytössä</p>
          </article>
        ))}
      </section>
    </main>
  );
}
