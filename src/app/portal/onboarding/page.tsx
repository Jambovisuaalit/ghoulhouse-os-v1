import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { ServiceGuides } from "@/components/portal/service-guides";
import { requireCustomerAccess } from "@/lib/portal/customer-access";
import { portalCopy, portalLocale, portalPath } from "@/lib/portal/guide-content";
import { listPortalServices } from "@/lib/portal/service-entitlements";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; review?: string }>;
}) {
  const q = await searchParams;
  const locale = portalLocale(q.lang);
  const c = portalCopy(locale);
  const access = await requireCustomerAccess();
  const services = await listPortalServices();
  const client = await createClient();
  const { data, error } = await client
    .from("customer_portal_onboarding")
    .select("current_step,completed_at,skipped_at")
    .eq("access_id", access.id)
    .eq("onboarding_version", 1)
    .maybeSingle();
  if (error) notFound();
  const review = q.review === "1";
  const step = data?.current_step ?? 1;
  if ((data?.completed_at || data?.skipped_at) && !review) redirect(portalPath("/portal", locale));
  if (!Number.isInteger(step) || step < 1 || step > 5) notFound();
  return (
    <main lang={locale} className="bg-card text-card-foreground mx-auto max-w-2xl space-y-6 rounded-xl border p-6">
      <div className="flex items-center justify-between">
        <p className="font-black">GHOULHOUSE</p>
        <form method="post" action="/portal/sign-out">
          <button type="submit" className="min-h-11 rounded border px-3 text-sm">
            {c.signout}
          </button>
        </form>
        <nav aria-label="Language">
          <Link href={review ? "/portal/onboarding?review=1" : "/portal/onboarding"} className="underline">
            FI
          </Link>{" "}
          ·{" "}
          <Link
            href={portalPath(review ? "/portal/onboarding?review=1" : "/portal/onboarding", "en")}
            className="underline"
          >
            EN
          </Link>
        </nav>
      </div>
      {review ? (
        <>
          <h1 className="text-2xl font-bold">{c.help}</h1>
          <ServiceGuides services={services} locale={locale} details />
          <Link className="underline" href={portalPath("/portal/help", locale)}>
            {c.help}
          </Link>
        </>
      ) : (
        <>
          <p>
            {c.step} {step}/5
          </p>
          <progress className="h-2 w-full accent-[#C9282D]" value={step} max={5} aria-label={`${c.step} ${step}/5`} />
          <h1 className="text-2xl font-bold">{c.commonSteps[step - 1]}</h1>
          <p>{c.commonCopy[step - 1]}</p>
          {(step === 2 || step === 3) && <ServiceGuides services={services} locale={locale} details={step === 3} />}
          <form method="post" action="/portal/onboarding/progress" className="flex flex-wrap gap-3">
            <input type="hidden" name="lang" value={locale} />
            <input type="hidden" name="expected_step" value={step} />
            <button
              type="submit"
              name="intent"
              value="back"
              disabled={step === 1}
              className="min-h-11 rounded border px-4 disabled:opacity-40"
            >
              {c.back}
            </button>
            <button
              type="submit"
              name="intent"
              value="next"
              className="min-h-11 rounded bg-[#C9282D] px-4 font-semibold text-white"
            >
              {step === 5 ? c.finish : c.next}
            </button>
            <button type="submit" name="intent" value="skip" className="min-h-11 px-3 underline">
              {c.skip}
            </button>
          </form>
        </>
      )}
    </main>
  );
}
