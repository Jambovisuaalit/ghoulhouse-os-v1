import Link from "next/link";
import { redirect } from "next/navigation";

import { EntityDetail } from "@/components/entity/entity-detail";
import { requirePermission } from "@/lib/auth/authorization.server";
import { activeMemberNames } from "@/lib/workspace/member-directory";
import { workspaceContext } from "@/lib/workspace/server";

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) redirect("/404");
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) redirect("/403");
  const org = context.active.id;
  if (
    !(await requirePermission(context.client, org, "organization.members_read").then(
      () => true,
      () => false,
    ))
  )
    redirect("/403");
  const member = await context.client
    .from("memberships")
    .select("profile_id,status,created_at")
    .eq("organization_id", org)
    .eq("profile_id", id)
    .maybeSingle();
  if (member.error) return <p role="alert">Ei saatavilla.</p>;
  if (!member.data) redirect("/404");
  const names = await activeMemberNames(context.client, [member.data]).catch(() => null);
  const roles = await context.client
    .from("membership_roles")
    .select("role_code,granted_at")
    .eq("organization_id", org)
    .eq("profile_id", id)
    .limit(100);
  const auditAllowed = await requirePermission(context.client, org, "audit.read").then(
    () => true,
    () => false,
  );
  const history = auditAllowed
    ? await context.client
        .from("audit_logs")
        .select("id,event,role_code,occurred_at,old_state,new_state")
        .eq("organization_id", org)
        .eq("subject_id", id)
        .order("occurred_at", { ascending: false })
        .limit(100)
    : null;
  return (
    <>
      <Link className="underline" href="/workspace/organization/members">
        Jäsenrekisteri
      </Link>
      <EntityDetail
        name="Jäsenkortti"
        id={id}
        status={member.data.status === "active" ? "Aktiivinen" : "Keskeytetty"}
        owner={null}
        fields={[
          { label: "Profiilinimi", value: names?.get(id) ?? null },
          { label: "Jäsenyys luotu", value: member.data.created_at },
        ]}
      >
        {names === null && <p role="alert">Profiilinimeä ei voitu ladata.</p>}
        <section>
          <h2 className="font-semibold">Organisaatiokohtaiset roolit</h2>
          {roles.error ? (
            <p>Ei saatavilla</p>
          ) : roles.data.length ? (
            <ul>
              {roles.data.map((r) => (
                <li key={r.role_code}>
                  {r.role_code} · {r.granted_at}
                </li>
              ))}
            </ul>
          ) : (
            <p>Ei rooleja.</p>
          )}
        </section>
        {auditAllowed && (
          <section>
            <h2 className="font-semibold">Käyttöoikeushistoria (enintään 100)</h2>
            {!history || history.error ? (
              <p>Ei saatavilla</p>
            ) : history.data.length ? (
              <ul>
                {history.data.map((r) => (
                  <li key={r.id}>
                    {r.occurred_at} · {r.event} · {r.role_code ?? "—"} · {r.old_state ?? "—"} → {r.new_state ?? "—"}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Ei tapahtumia.</p>
            )}
          </section>
        )}
        <p role="status">Roolimuutokset ja jäsenyyden keskeyttäminen odottavat käyttöönottoa.</p>
      </EntityDetail>
    </>
  );
}
