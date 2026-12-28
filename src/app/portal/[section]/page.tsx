import { notFound } from "next/navigation";

import { PortalShell } from "@/components/portal/portal-shell";
import { PortalView } from "@/components/portal/portal-view";
import { portalSections } from "@/lib/portal/registry";
export default async function PortalSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!section || !portalSections.some((x) => x[0] === section)) notFound();
  return (
    <PortalShell>
      <PortalView section={section} />
    </PortalShell>
  );
}
