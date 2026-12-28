import type { ReactNode } from "react";

import { notFound } from "next/navigation";

import { portalPreviewEnabled } from "@/lib/portal/release";
export const dynamic = "force-dynamic";
export default function PortalLayout({ children }: { children: ReactNode }) {
  if (!portalPreviewEnabled()) notFound();
  return children;
}
