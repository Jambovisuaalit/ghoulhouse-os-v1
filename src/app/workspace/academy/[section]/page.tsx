import Link from "next/link";
import { redirect } from "next/navigation";

import { academySections } from "@/lib/hr/registry";
import { workspaceContext } from "@/lib/workspace/server";
export default async function AcademyPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const current = academySections.find(([id]) => id === section);
  if (!current) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  if (section === "trainer") redirect("/403");
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">GhoulHouse Academy</h1>
      <p role="status">Koulutustietolähde ja henkilökohtaiset koulutusoikeudet odottavat käyttöönottoa.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {["Koulutusmoduulit", "Materiaalit", "Harjoitukset", "Testit", "Oma eteneminen", "Hyväksytyt suoritukset"].map(
          (x) => (
            <section key={x} className="rounded border p-4">
              <h2 className="font-semibold">{x}</h2>
              <p>Ei saatavilla</p>
            </section>
          ),
        )}
      </div>
      <Link href="/workspace">Takaisin työtilaan</Link>
    </section>
  );
}
