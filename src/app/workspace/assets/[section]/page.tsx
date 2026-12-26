import Link from "next/link";
import { redirect } from "next/navigation";

import { TableRegion } from "@/components/ghoulhouse/patterns";
import { assetFields, assetSections } from "@/lib/assets/registry";
import { requirePermission } from "@/lib/auth/authorization.server";
import { workspaceContext } from "@/lib/workspace/server";

import { UploadStaging } from "./upload";
export default async function AssetsPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const current = assetSections.find(([id]) => id === section);
  if (!current) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active.id;
  if (
    !(await requirePermission(context.client, org, "production.read").then(
      () => true,
      () => false,
    ))
  )
    redirect("/403");
  const create = await requirePermission(context.client, org, "production.create").then(
    () => true,
    () => false,
  );
  if (section === "upload" && !create) redirect("/403");
  const unavailable = (
    <p role="status" className="rounded border p-4">
      Ei saatavilla. Asiakaskohtaisesti valtuutettua materiaalitietolähdettä ei ole kytketty.
    </p>
  );
  const columns =
    section === "versions"
      ? ["Versio", "Tekijä", "Aikaleima", "Muutos"]
      : section === "permissions"
        ? ["Materiaali", "Käyttöoikeus", "Käyttölupa", "Voimassaolo"]
        : section === "folders"
          ? ["Asiakas", "Projekti", "Kansio"]
          : assetFields;
  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{current[1]}</h1>
      <nav aria-label="Materiaalikirjasto" className="flex flex-wrap gap-3">
        {assetSections
          .filter(([id]) => id !== "upload" || create)
          .map(([id, label]) => (
            <Link
              key={id}
              aria-current={section === id ? "page" : undefined}
              className="inline-flex min-h-11 items-center underline"
              href={`/workspace/assets/${id}`}
            >
              {label}
            </Link>
          ))}
      </nav>
      {section === "upload" ? (
        <UploadStaging />
      ) : section === "preview" ? (
        <>
          <div className="rounded-lg border p-8 text-center">
            <h2 className="font-semibold">Kuva-, video- ja PDF-esikatselu</h2>
            <p>Odottaa valtuutettua tiedostolinkkiä.</p>
          </div>
          {unavailable}
        </>
      ) : section === "grid" || section === "brand" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{unavailable}</div>
      ) : (
        <>
          <TableRegion label={current[1]}>
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {columns.map((label) => (
                    <th key={label} scope="col" className="p-3 text-left">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
            </table>
          </TableRegion>
          {unavailable}
        </>
      )}
    </section>
  );
}
