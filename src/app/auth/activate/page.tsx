import { redirect } from "next/navigation";

import { verifiedIdentity } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

import { PasswordField } from "../password-field";
import { AuthSubmit } from "../submit";

export default async function ActivatePage() {
  const user = await (async () => {
    try {
      return await verifiedIdentity(await createClient());
    } catch {
      return null;
    }
  })();
  if (!user) redirect("/login?status=invalid");
  return (
    <>
      <h1 className="text-2xl font-bold">Aktivoi käyttäjätili</h1>
      <p>Aseta vähintään 12 merkin salasana. Kirjaudut sen jälkeen sisään uudelleen.</p>
      <form action="/auth/password" method="post" className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="password" className="block text-sm font-medium">
            Uusi salasana
          </label>
          <PasswordField id="password" autoComplete="new-password" minLength={12} />
        </div>
        <div className="space-y-2">
          <label htmlFor="confirm" className="block text-sm font-medium">
            Salasana uudelleen
          </label>
          <PasswordField id="confirm" autoComplete="new-password" minLength={12} />
        </div>
        <AuthSubmit>Aseta salasana</AuthSubmit>
      </form>
    </>
  );
}
