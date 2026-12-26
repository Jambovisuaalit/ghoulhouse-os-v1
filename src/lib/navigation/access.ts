import type { Permission } from "@/lib/auth/authorization";
import { dashboards } from "@/lib/dashboard/registry";
import { reports } from "@/lib/reporting/registry";

import { operationalRoutes } from "./route-registry";

// Mirrors existing page guards; never grants a new business permission.
export function routePermissions(pathname: string): Permission[] {
  const exact = operationalRoutes.find((route) => route.href === pathname)?.permission;
  if (exact) return [exact];
  const [, root, module, section] = pathname.split("/");
  if (root !== "workspace") return [];
  if (module === "dashboard") {
    const definition = dashboards.find((item) => item.id === section);
    return definition ? [definition.permission] : [];
  }
  if (module === "reports") {
    const definition = reports.find((item) => item[0] === section);
    return definition ? [definition[2]] : [];
  }
  if (module === "organization") {
    if (section === "audit") return ["audit.read"];
    if (section && section !== "overview") return ["organization.members_read"];
    return [];
  }
  const read: Record<string, Permission> = {
    crm: "sales.read",
    sales: "sales.read",
    commercial: "sales.read",
    accounts: "accounts.read",
    projects: "production.read",
    production: "production.read",
    assets: "production.read",
    finance: "finance.read",
    hr: "hr.read",
    academy: "hr.read",
    admin: "technical.read",
  };
  const required: Permission[] = read[module] ? [read[module]] : [];
  if (
    (module === "crm" && (section === "create" || section === "import")) ||
    (module === "commercial" && section === "generator")
  )
    required.push("sales.create");
  if (module === "sales" && ["contact", "discovery"].includes(section)) required.push("sales.update");
  if (module === "projects" && section === "create") required.push("production.create");
  if (module === "assets" && section === "upload") required.push("production.create");
  return required;
}
