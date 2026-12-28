import Link from "next/link";
import { notFound } from "next/navigation";

import { CustomerLayout } from "@/components/portal/customer-layout";
import { ProjectResources } from "@/components/portal/project-resources";
import { ServiceGuides } from "@/components/portal/service-guides";
import { requireCustomerAccess } from "@/lib/portal/customer-access";
import { portalCopy, portalLocale, portalPath } from "@/lib/portal/guide-content";
import { loadPortalProjects } from "@/lib/portal/project-data";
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
      <CustomerLayout locale={locale} active="/portal/help">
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
  if (section === "documents" || section === "billing") {
    const services = await listPortalServices();
    const results = await Promise.all(services.map((service) => loadPortalProjects(service)));
    const projects = results.some((result) => result === null) ? null : results.flatMap((result) => result ?? []);
    return (
      <CustomerLayout locale={locale} active={`/portal/${section}`}>
        <section lang={locale} className="space-y-4">
          <h1 className="text-2xl font-bold">{section === "documents" ? c.documents : c.billing}</h1>
          <ProjectResources
            projects={projects}
            locale={locale}
            sectionKey={section === "documents" ? "documents" : "invoices"}
          />
          <p className="text-muted-foreground text-sm">
            {locale === "fi"
              ? "Vain erikseen julkaistut tiedot näkyvät. Tyhjä näkymä ei vahvista lasku- tai maksutilannetta."
              : "Only explicitly published records are shown. An empty view does not confirm billing or payment status."}
          </p>
        </section>
      </CustomerLayout>
    );
  }
  notFound();
}
