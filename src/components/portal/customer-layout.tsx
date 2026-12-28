import type { ReactNode } from "react";

import Link from "next/link";

import { listPortalServices } from "@/lib/portal/service-entitlements";

const commonLinks = [
  ["/portal", "Etusivu"],
  ["/portal/documents", "Asiakirjat"],
  ["/portal/billing", "Laskutus"],
  ["/portal/help", "Ohjeet ja tuki"],
] as const;

export async function CustomerLayout({ children }: { children: ReactNode }) {
  const services = await listPortalServices();
  const links = [
    ...commonLinks.slice(0, 1),
    ...services.map((service) =>
      service === "digital_launch"
        ? (["/portal/website", "Verkkosivusto"] as const)
        : (["/portal/social", "Sosiaalinen media"] as const),
    ),
    ...commonLinks.slice(1),
  ];
  return (
    <div className="min-h-dvh bg-[#F7F4EF] text-[#111111]">
      <a href="#portal-main" className="sr-only focus:not-sr-only">
        Siirry sisältöön
      </a>
      <header className="border-b border-[#E6DFD5] bg-[#111111] text-[#F7F4EF]">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-8">
          <Link href="/portal" className="text-xl font-black tracking-tight">
            GHOULHOUSE
          </Link>
          <p className="text-sm">Asiakasportaali</p>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-4 p-4 md:grid-cols-[220px_minmax(0,1fr)] md:p-8">
        <nav aria-label="Asiakasportaalin navigaatio" className="flex flex-wrap gap-2 md:flex-col">
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className="flex min-h-11 items-center rounded-md border border-[#E6DFD5] px-4 py-2 font-medium hover:border-[#C9282D] focus-visible:outline-2 focus-visible:outline-[#C9282D]"
            >
              {label}
            </Link>
          ))}
        </nav>
        <main id="portal-main" className="min-w-0 rounded-xl border border-[#E6DFD5] p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
