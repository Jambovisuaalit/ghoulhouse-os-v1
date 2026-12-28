import Link from "next/link";
import { redirect } from "next/navigation";

import { z } from "zod";

import { Feedback, PageHeader } from "@/components/ghoulhouse/patterns";
import { requirePermission } from "@/lib/auth/authorization.server";
import { commercialSections } from "@/lib/commercial/registry";
import { commercialNavigation } from "@/lib/workspace/navigation";
import { workspaceContext } from "@/lib/workspace/server";

import { PersistentCommercial } from "./persistent-view";
export default async function CommercialPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ saved?: string; company?: string; opportunity?: string }>;
}) {
  const query = await searchParams;
  const saved = query.saved === "true";
  if (
    (query.company && !z.uuid().safeParse(query.company).success) ||
    (query.opportunity && !z.uuid().safeParse(query.opportunity).success)
  )
    redirect("/403");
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
      <PageHeader title={current[1]} />
      <nav aria-label="Kaupallinen järjestelmä" className="flex flex-wrap gap-3">
        {commercialSections
          .filter(([id]) => commercialNavigation.has(id) && (id !== "generator" || create))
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
      {saved && <Feedback kind="success">Tallennus vahvistettu.</Feedback>}
      <PersistentCommercial
        client={context.client}
        org={org}
        userId={context.userId}
        section={section}
        create={create}
        preferredCompany={section === "generator" ? query.company : undefined}
        preferredOpportunity={section === "generator" ? query.opportunity : undefined}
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
