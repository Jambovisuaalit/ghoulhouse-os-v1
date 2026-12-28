import Link from "next/link";

import { type PortalLocale, portalCopy, portalPath, type ServiceCode, serviceGuides } from "@/lib/portal/guide-content";
export function ServiceGuides({
  services,
  locale,
  details = false,
}: {
  services: readonly ServiceCode[];
  locale: PortalLocale;
  details?: boolean;
}) {
  const copy = portalCopy(locale);
  const guides = serviceGuides(services, locale);
  return (
    <div className="space-y-4" data-testid="customer-services">
      {guides.length === 0 ? (
        <p role="status">{copy.noServices}</p>
      ) : (
        guides.map((guide) => (
          <section
            key={guide.code}
            data-testid={"service-" + guide.code}
            className="rounded-lg border bg-card p-4 text-card-foreground"
          >
            <h2 className="text-lg font-semibold">{guide.title}</h2>
            <p className="mt-1 text-sm">{guide.short}</p>
            {details ? (
              <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm">
                {guide.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            ) : null}
            <Link className="mt-3 inline-flex min-h-11 items-center underline" href={portalPath(guide.href, locale)}>
              {guide.title}
            </Link>
          </section>
        ))
      )}
    </div>
  );
}
