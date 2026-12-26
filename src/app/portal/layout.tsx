import type { ReactNode } from "react";

import { notFound } from "next/navigation";
// Deliberate unconditional release gate. Do not remove until customer authorization is approved and tested.
export default function PortalLayout({ children: _children }: { children: ReactNode }) {
  notFound();
}
