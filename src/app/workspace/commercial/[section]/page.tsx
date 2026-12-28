import Link from "next/link";
import { redirect } from "next/navigation";

import { requirePermission } from "@/lib/auth/authorization.server";
import { commercialSections, operationalCommercialSections } from "@/lib/commercial/registry";
import { workspaceContext } from "@/lib/workspace/server";

import { PersistentCommercial } from "./persistent-view";
export default async function CommercialPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const saved = (await searchParams).saved === "true";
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
        {operationalCommercialSections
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
        <Link className="inline-flex min-h-11 items-center underline" href="/workspace/commercial/evidence">
          Kaupallinen näyttö
        </Link>
      </nav>
      {saved && <p role="status">Tallennus vahvistettu.</p>}
      <PersistentCommercial
        client={context.client}
        org={org}
        userId={context.userId}
        section={section}
        create={create}
        manager={
          await requirePermission(context.client, org, "management.write").then(
            () => true,
            () => false,
          )
        }
      />
    </section>
  );
}
