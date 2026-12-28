import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CustomerLayout } from "@/components/portal/customer-layout";
import { requireCustomerAccess } from "@/lib/portal/customer-access";
import { listPortalServices } from "@/lib/portal/service-entitlements";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export default async function PortalHome() {
 const access = await requireCustomerAccess();
 const client = await createClient();
 const { data, error } = await client.from("customer_portal_onboarding").select("completed_at, skipped_at").eq("access_id",access.id).eq("onboarding_version",1).maybeSingle();
 if(error) notFound();
 if(!data?.completed_at && !data?.skipped_at) redirect("/portal/onboarding");
 const services = await listPortalServices();
 return <CustomerLayout><div className="space-y-6"><h1 className="text-2xl font-bold">Oma asiakasportaali</h1><p>Omat palvelusi ja yhteydenpito GhoulHouseen.</p><h2 className="text-lg font-semibold">Palvelut</h2><div className="grid gap-4 sm:grid-cols-2">{services.map(service => <Link key={service} href={service==="digital_launch"?"/portal/website":"/portal/social"} className="rounded-lg border border-[#E6DFD5] p-5"><h3 className="font-bold">{service==="digital_launch"?"Digital Launch":"Social Media"}</h3><p className="mt-2 text-sm">{service==="digital_launch"?"Verkkosivusto ja remonttilaskuri":"Sisällöt ja materiaalit"}</p><p className="mt-3 text-sm underline">Avaa palvelu</p></Link>)}</div>{services.length===0 && <p>Palvelutietoja ei ole saatavilla.</p>}<h2 className="text-lg font-semibold">Asiointi</h2><div className="flex flex-wrap gap-4">{[["documents","Asiakirjat"],["billing","Laskutus"],["help","Ohjeet ja tuki"]].map(([path,label])=><Link key={path} href={"/portal/"+path} className="underline">{label}</Link>)}</div></div></CustomerLayout>;
}
