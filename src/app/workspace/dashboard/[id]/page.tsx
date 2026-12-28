import Link from "next/link";
import { redirect } from "next/navigation";

import { allowedDashboards } from "@/lib/dashboard/access.server";
import { dashboards } from "@/lib/dashboard/registry";
import { roleHomes } from "@/lib/dashboard/role-home";
import { getRoleHome } from "@/lib/dashboard/role-home.server";
import { workspaceContext } from "@/lib/workspace/server";

import { RoleHomeView } from "../../_components/role-home-view";

export default async function DashboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!dashboards.some((dashboard) => dashboard.id === id)) redirect("/404");
  const role = roleHomes.find((entry) => entry.id === id);
  if (role) {
    const context = await workspaceContext().catch(() => null);
    if (!context?.active) redirect("/403");
    const data = await getRoleHome(context, role.id);
    if (!data) redirect("/403");
    return <RoleHomeView data={data} organization={context.active.name} />;
  }
  const allowed = await allowedDashboards().catch(() => []);
  const dashboard = allowed.find((entry) => entry.id === id);
  if (!dashboard) redirect("/403");
  return (
    <div className="space-y-6">
      <Link href="/workspace" className="inline-flex min-h-11 items-center underline">
        Työtila
      </Link>
      <h1 className="text-2xl font-bold">{dashboard.title} – dashboard</h1>
      <p className="text-muted-foreground text-sm">Mittareiden tietolähteitä ei ole vielä kytketty.</p>
      <section aria-label="Tunnusluvut" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {dashboard.metrics.map((label) => (
          <dl key={label} className="bg-card rounded-lg border p-4">
            <dt className="text-sm font-medium">{label}</dt>
            <dd className="mt-3 text-xl font-semibold">Ei saatavilla</dd>
          </dl>
        ))}
      </section>
      <section aria-label="Työnkulut ja raportit" className="grid gap-4 lg:grid-cols-2">
        {dashboard.panels.map((label) => (
          <section key={label} className="bg-card min-h-36 rounded-lg border p-4">
            <h2 className="font-semibold">{label}</h2>
            <p className="text-muted-foreground mt-6 text-sm">Ei saatavilla</p>
          </section>
        ))}
      </section>
    </div>
  );
}
