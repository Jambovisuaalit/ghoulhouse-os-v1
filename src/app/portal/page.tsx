import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { CustomerLayout } from "@/components/portal/customer-layout";
import { ServiceGuides } from "@/components/portal/service-guides";
import { requireCustomerAccess } from "@/lib/portal/customer-access";
import { portalCopy, portalLocale, portalPath } from "@/lib/portal/guide-content";
import { listPortalServices } from "@/lib/portal/service-entitlements";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export default async function PortalHome({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const locale = portalLocale((await searchParams).lang);
  const c = portalCopy(locale);
  const access = await requireCustomerAccess();
  const services = await listPortalServices();
  const client = await createClient();
  const progress = await client
    .from("customer_portal_onboarding")
    .select("completed_at,skipped_at")
    .eq("access_id", access.id)
    .eq("onboarding_version", 1)
    .maybeSingle();
  if (progress.error) notFound();
  if (!progress.data?.completed_at && !progress.data?.skipped_at) redirect(portalPath("/portal/onboarding", locale));
  return (
    <CustomerLayout>
      <section lang={locale} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">{c.start}</h1>
          <nav aria-label="Language">
            <Link href="/portal" className="underline">
              FI
            </Link>{" "}
            ·{" "}
            <Link href="/portal?lang=en" className="underline">
              EN
            </Link>
          </nav>
        </div>
        <p role="status">
          {progress.data?.completed_at ? c.complete : progress.data?.skipped_at ? c.skipped : c.pending}
        </p>
        <h2 className="text-xl font-semibold">{c.heading}</h2>
        <ServiceGuides services={services} locale={locale} />
        <Link href={portalPath("/portal/help", locale)} className="underline">
          {c.review}
        </Link>
      </section>
    </CustomerLayout>
  );
}
