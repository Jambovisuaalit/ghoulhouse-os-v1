import Link from "next/link";
import { notFound } from "next/navigation";

import { CustomerLayout } from "@/components/portal/customer-layout";
import { ServiceGuides } from "@/components/portal/service-guides";
import { requireCustomerAccess } from "@/lib/portal/customer-access";
import { portalCopy, portalLocale, portalPath } from "@/lib/portal/guide-content";
import { listPortalServices } from "@/lib/portal/service-entitlements";
export const dynamic = "force-dynamic";
export default async function PortalSection({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const { section } = await params;
  const locale = portalLocale((await searchParams).lang);
  const c = portalCopy(locale);
  await requireCustomerAccess();

  if (section === "help") {
    const services = await listPortalServices();
    return (
      <CustomerLayout>
        <section lang={locale} className="space-y-5">
          <h1 className="text-2xl font-bold">{c.help}</h1>
          <ServiceGuides services={services} locale={locale} details />
          <Link href={portalPath("/portal/onboarding?review=1", locale)} className="underline">
            {c.review}
          </Link>
          <a className="block underline" href="mailto:hello@ghoulhouse.fi">
            hello@ghoulhouse.fi
          </a>
        </section>
      </CustomerLayout>
    );
  }
  if (section === "documents" || section === "billing")
    return (
      <CustomerLayout>
        <section lang={locale} className="space-y-4">
          <h1 className="text-2xl font-bold">{section === "documents" ? c.documents : c.billing}</h1>
          <p role="status">{c.statusUnavailable}</p>
        </section>
      </CustomerLayout>
    );
  notFound();
}
