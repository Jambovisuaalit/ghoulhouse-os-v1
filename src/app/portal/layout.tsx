import type { ReactNode } from "react";
export const dynamic = "force-dynamic";
// Route handlers and protected pages independently enforce customer access.
export default function PortalLayout({ children }: { children: ReactNode }) { return children; }
