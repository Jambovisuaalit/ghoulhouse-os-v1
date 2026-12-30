import type { ReactNode } from "react";

import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/ghoulhouse/patterns";
import { requirePermission } from "@/lib/auth/authorization.server";
import { organizationNavigation } from "@/lib/workspace/navigation";
import { activeMemberNames } from "@/lib/workspace/member-directory";
import { workspaceContext } from "@/lib/workspace/server";

const sections = [
  ["overview", "Organisaation perustiedot"],
  ["members", "Jäsenrekisteri"],
  ["invites", "Käyttäjäkutsut"],
  ["roles", "Roolirekisteri"],
  ["permissions", "Käyttöoikeusmatriisi"],
  ["pending", "Aktivointia odottavat jäsenyydet"],
  ["audit", "Auditointiloki"],
] as const;

export default async function OrganizationPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!sections.some(([id]) => id === section)) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active;
  const permitted = async (permission: "organization.members_read" | "audit.read") =>
    requirePermission(context.client, org.id, permission).then(
      () => true,
      () => false,
    );
  const [members, audit] = await Promise.all([permitted("organization.members_read"), permitted("audit.read")]);
  if (section !== "overview" && !(section === "audit" ? audit : members)) redirect("/403");
  const title = sections.find(([id]) => id === section)?.[1];
  const pending = (
    <p role="status" className="rounded border p-4">
      Odottaa käyttöönottoa. Muutostoimintoja ei ole aktivoitu.
    </p>
  );
  let body: ReactNode;
  try {
    if (section === "overview")
      body = (
        <dl className="space-y-3">
          <dt>Nimi</dt>
          <dd>{org.name}</dd>
          <dt>Tunniste</dt>
          <dd className="break-all">{org.id}</dd>
          <dt>Tila</dt>
          <dd>Aktiivinen</dd>
        </dl>
      );
    else if (section === "members") {
      const result = await context.client
        .from("memberships")
        .select("profile_id,status,created_at")
        .eq("organization_id", org.id)
        .order("profile_id")
        .limit(100);
      if (result.error) throw new Error();
      const names = await activeMemberNames(context.client, result.data);
      body = (
        <>
          <p className="text-sm">Enintään 100 tietuetta. Nimet näytetään aktiivisille jäsenille.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th scope="col">Profiilinimi</th>
                  <th scope="col">Jäsentunniste</th>
                  <th scope="col">Tila</th>
                  <th scope="col">Luotu</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((row) => (
                  <tr key={row.profile_id} className="border-t">
                    <td>{names.get(row.profile_id) ?? "Ei saatavilla"}</td>
                    <td className="py-3">
                      <Link className="underline" href={`/workspace/organization/member/${row.profile_id}`}>
                        {row.profile_id}
                      </Link>
                    </td>
                    <td>{row.status === "active" ? "Aktiivinen" : "Keskeytetty"}</td>
                    <td>{row.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!result.data.length && <p>Ei tietueita.</p>}
        </>
      );
    } else if (section === "roles" || section === "permissions") {
      const result = await context.client
        .from(section === "roles" ? "roles" : "role_permissions")
        .select(section === "roles" ? "code,label" : "role_code,permission_code")
        .limit(100);
      if (result.error) throw new Error();
      body = (
        <>
          <ul className="space-y-2">
            {result.data.map((row, i) => (
              <li key={i} className="rounded border p-3">
                {Object.values(row).join(" · ")}
              </li>
            ))}
          </ul>
          {pending}
        </>
      );
    } else if (section === "audit") {
      const result = await context.client
        .from("audit_logs")
        .select("id,event,subject_id,role_code,old_state,new_state,occurred_at")
        .eq("organization_id", org.id)
        .order("occurred_at", { ascending: false })
        .limit(100);
      if (result.error) throw new Error();
      body = (
        <>
          <p>Enintään 100 viimeisintä tapahtumaa.</p>
          <ul className="space-y-2">
            {result.data.map((row) => (
              <li key={row.id} className="rounded border p-3 break-words">
                {row.occurred_at} · {row.event} · {row.subject_id ?? "—"} · {row.role_code ?? "—"} ·{" "}
                {row.old_state ?? "—"} → {row.new_state ?? "—"}
              </li>
            ))}
          </ul>
          {!result.data.length && <p>Ei tapahtumia.</p>}
        </>
      );
    } else body = pending;
  } catch {
    body = <p role="alert">Ei saatavilla. Tietoja ei voitu ladata.</p>;
  }
  return (
    <section className="space-y-5">
      <PageHeader title={title ?? "Organisaatio"} />
      <nav aria-label="Organisaatiohallinta" className="flex flex-wrap gap-3">
        {sections
          .filter(([id]) => organizationNavigation.has(id) && (id === "overview" || (id === "audit" ? audit : members)))
          .map(([id, label]) => (
            <Link
              key={id}
              aria-current={section === id ? "page" : undefined}
              className="inline-flex min-h-11 items-center underline"
              href={`/workspace/organization/${id}`}
            >
              {label}
            </Link>
          ))}
      </nav>
      {body}
    </section>
  );
}
