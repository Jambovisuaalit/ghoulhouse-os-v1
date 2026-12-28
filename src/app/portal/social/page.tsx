import { CustomerLayout } from "@/components/portal/customer-layout";
import { requirePortalService } from "@/lib/portal/service-entitlements";
export const dynamic = "force-dynamic";
export default async function ServicePage() {
 await requirePortalService("social_media");
 const sections = ["Sisällöt","Julkaisukalenteri","Materiaalit","Hyväksynnät","Kuukausiraportit"];
 return <CustomerLayout><div className="space-y-5"><h1 className="text-2xl font-bold">Social Media</h1><p className="text-sm">Palvelun käyttöoikeus on aktiivinen. Projektitietoja ei ole vielä yhdistetty tähän näkymään.</p><div className="grid gap-4 sm:grid-cols-2">{sections.map(section=><section key={section} className="rounded-lg border border-[#E6DFD5] p-4"><h2 className="font-semibold">{section}</h2><p className="mt-2 text-sm">Tietoja ei ole saatavilla.</p></section>)}</div></div></CustomerLayout>;
}
