import { notFound, redirect } from "next/navigation";
import { requireCustomerAccess } from "@/lib/portal/customer-access";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const steps = [
  ["Tervetuloa", "Omat palvelusi ja yhteydenpito GhoulHouseen löytyvät asiakasportaalista."],
  ["Omat palvelusi", "Näet palvelunäkymät, joihin sinulle on myönnetty käyttöoikeus."],
  ["Verkkosivusto ja liidit", "Jos verkkosivustopalvelu kuuluu sopimukseesi, voit seurata sen toimituksia ja tarjouspyyntöjä palvelunäkymässä."],
  ["Sosiaalinen media", "Jos somepalvelu kuuluu sopimukseesi, sen näkymä sisältää ohjeet materiaalien toimittamiseen ja sisältöjen hyväksymiseen."],
  ["Valmis aloittamaan", "Asiakirjat, laskutus ja käyttöohjeet löytyvät portaalin navigaatiosta niiden käyttöönoton jälkeen."],
] as const;

export default async function OnboardingPage() {
  const access = await requireCustomerAccess();
  const client = await createClient();
  const { data, error } = await client.from("customer_portal_onboarding")
    .select("current_step, completed_at, skipped_at").eq("access_id", access.id).eq("onboarding_version", 1).maybeSingle();
  if (error) notFound();
  if (data?.completed_at || data?.skipped_at) redirect("/portal");
  const step = data?.current_step ?? 1;
  const item = steps[step - 1];
  if (!item) notFound();
  return (
    <main className="mx-auto max-w-lg space-y-6 rounded-xl border border-[#E6DFD5] bg-[#F7F4EF] p-6 text-[#111111]">
      <p className="font-black">GHOULHOUSE</p>
      <p>Vaihe {step}/5</p>
      <progress className="h-2 w-full accent-[#C9282D]" value={step} max={5} aria-label="Käyttöönoton eteneminen" />
      <h1 className="text-2xl font-bold">{item[0]}</h1>
      <p>{item[1]}</p>
      <form method="post" action="/portal/onboarding/progress" className="flex flex-wrap gap-3">
        <button name="intent" value="back" disabled={step === 1} className="min-h-11 rounded border px-4 disabled:opacity-40">Takaisin</button>
        <button name="intent" value="next" className="min-h-11 rounded bg-[#C9282D] px-4 font-semibold text-white">{step === 5 ? "Siirry portaaliin" : "Jatka"}</button>
        <button name="intent" value="skip" className="min-h-11 px-3 underline">Ohita käyttöönotto</button>
      </form>
    </main>
  );
}
