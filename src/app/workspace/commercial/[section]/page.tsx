import Link from "next/link";
import { redirect } from "next/navigation";

import { requirePermission } from "@/lib/auth/authorization.server";
import { commercialSections } from "@/lib/commercial/registry";
import { workspaceContext } from "@/lib/workspace/server";

import { CommercialWizard } from "./wizard";
export default async function CommercialPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const current = commercialSections.find(([id]) => id === section);
  if (!current) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active.id;
  const read = await requirePermission(context.client, org, "sales.read").then(
    () => true,
    () => false,
  );
  if (!read) redirect("/403");
  const create = await requirePermission(context.client, org, "sales.create").then(
    () => true,
    () => false,
  );
  if (section === "generator" && !create) redirect("/403");
  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{current[1]}</h1>
      <nav aria-label="Kaupallinen järjestelmä" className="flex flex-wrap gap-3">
        {commercialSections
          .filter(([id]) => id !== "generator" || create)
          .map(([id, label]) => (
            <Link
              key={id}
              aria-current={id === section ? "page" : undefined}
              className="inline-flex min-h-11 items-center underline"
              href={`/workspace/commercial/${id}`}
            >
              {label}
            </Link>
          ))}
      </nav>
      {section === "generator" ? (
        <CommercialWizard />
      ) : section === "catalog" || section === "product" ? (
        <article className="rounded-lg border p-4">
          <h2 className="font-semibold">Growth Pilot</h2>
          <p>750 €/kk + ALV · vähintään 3 kk</p>
          <p>Laskutus etukäteen · maksuehto 7 vrk</p>
          <p role="status">Vahvistettu lähtökohta. Versioitu tuotekatalogi odottaa tietointegraatiota.</p>
        </article>
      ) : (
        <p role="status" className="rounded-lg border p-4">
          Ei saatavilla. Odottaa hyväksyttyä kaupallista tietomallia ja palvelinrajapintaa.
        </p>
      )}
    </section>
  );
}
