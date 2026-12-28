import type { ReactNode } from "react";

import Link from "next/link";

import { cn } from "cn";

import { type PortalLocale, portalCopy, portalPath } from "@/lib/portal/guide-content";
import { listPortalServices } from "@/lib/portal/service-entitlements";

export async function CustomerLayout({
  children,
  locale = "fi",
  active = "/portal",
}: {
  children: ReactNode;
  locale?: PortalLocale;
  active?: string;
}) {
  const services = await listPortalServices();
  const c = portalCopy(locale);
  const fi = locale === "fi";
  const links = [
    ["/portal", c.dashboard],
    ...services.map((service) =>
      service === "digital_launch"
        ? ["/portal/website", fi ? "Verkkosivusto" : "Website"]
        : ["/portal/social", fi ? "Sosiaalinen media" : "Social media"],
    ),
    ["/portal/documents", c.documents],
    ["/portal/billing", c.billing],
    ["/portal/help", fi ? "Ohjeet ja tuki" : "Help and support"],
  ];
  return (
    <div lang={locale} className="min-h-dvh bg-[#F7F4EF] text-[#111111]">
      <a href="#portal-main" className="sr-only focus:not-sr-only">
        {fi ? "Siirry sisältöön" : "Skip to content"}
      </a>
      <header className="sticky top-0 z-30 border-b border-[#E6DFD5] bg-[#111111] text-[#F7F4EF]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <div>
            <Link href={portalPath("/portal", locale)} className="text-xl font-black tracking-tight">
              GHOULHOUSE
            </Link>
            <p className="text-xs text-[#E6DFD5]">{fi ? "Asiakasportaali" : "Customer portal"}</p>
          </div>
          <form method="post" action="/portal/sign-out">
            <input name="lang" type="hidden" value={locale} />
            <button
              type="submit"
              className="min-h-11 rounded-md border border-[#E6DFD5] px-3 text-sm font-medium hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#E6DFD5]"
            >
              {c.signout}
            </button>
          </form>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-4 p-4 md:grid-cols-[220px_minmax(0,1fr)] md:p-8">
        <nav
          aria-label={fi ? "Asiakasportaalin navigaatio" : "Customer portal navigation"}
          className="flex flex-wrap items-start gap-2 md:flex-col"
        >
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={portalPath(href, locale)}
              aria-current={active === href ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-md border px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-[#C9282D] md:w-full",
                active === href
                  ? "border-[#C9282D] bg-[#111111] text-white"
                  : "border-[#E6DFD5] bg-white hover:border-[#C9282D]",
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        <main
          id="portal-main"
          className="bg-card text-card-foreground min-w-0 rounded-xl border border-[#E6DFD5] p-4 sm:p-6"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
