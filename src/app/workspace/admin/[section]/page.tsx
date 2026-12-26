import Link from "next/link";
import { redirect } from "next/navigation";

import { requirePermission } from "@/lib/auth/authorization.server";
import { adminSections } from "@/lib/reporting/registry";
import { workspaceContext } from "@/lib/workspace/server";
export default async function AdminPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const current = adminSections.find((x) => x[0] === section);
  if (!current) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  if (
    !(await requirePermission(context.client, context.active.id, "technical.read").then(
      () => true,
      () => false,
    ))
  )
    redirect("/403");
  const fields =
    section === "health"
      ? ["Sovellus", "Tietokanta", "Tunnistautuminen", "Storage"]
      : section === "automations"
        ? ["Automaation nimi", "Ajastus", "Viimeisin ajo", "Tila"]
        : section === "jobs"
          ? ["Työ", "Aloitus", "Kesto", "Tila"]
          : section === "logs"
            ? ["Aikaleima", "Vakavuus", "Tapahtumaluokka"]
            : section === "security"
              ? ["Tietoturvatarkastukset", "Poikkeamat", "Viimeisin tarkastus"]
              : section === "releases"
                ? ["Versio", "Ympäristö", "Julkaisuaika", "Tila"]
                : ["Ominaisuus", "Ympäristö", "Tila"];
  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{current[1]}</h1>
      <nav aria-label="Järjestelmänhallinta" className="flex flex-wrap gap-3">
        {adminSections.map(([id, label]) => (
          <Link
            key={id}
            aria-current={section === id ? "page" : undefined}
            className="inline-flex min-h-11 items-center underline"
            href={`/workspace/admin/${id}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      <p role="status">Varmennettua teknistä telemetriaa ei ole kytketty.</p>
      {section === "integrations" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {["Supabase", "Vercel", "GitHub", "Netvisor", "Google Workspace", "Meta"].map((x) => (
            <section key={x} className="rounded border p-4">
              <h2 className="font-semibold">{x}</h2>
              <dl>
                <dt>Yhteyden tila</dt>
                <dd>Ei varmennettu</dd>
                <dt>Viimeisin onnistunut synkronointi</dt>
                <dd>Ei saatavilla</dd>
                <dt>Virheet</dt>
                <dd>Ei saatavilla</dd>
              </dl>
              <button disabled type="button" className="min-h-11 rounded border px-3">
                Tarkista yhteys
              </button>
            </section>
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((x) => (
              <dl key={x} className="rounded border p-4">
                <dt>{x}</dt>
                <dd>Ei saatavilla</dd>
              </dl>
            ))}
          </div>
          {section === "features" && <p>Ominaisuusasetusten muuttaminen ei ole käytössä.</p>}
        </>
      )}
    </section>
  );
}
