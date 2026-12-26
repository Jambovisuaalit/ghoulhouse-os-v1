import { redirect } from "next/navigation";

import { verifiedIdentity } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

import { AuthSubmit } from "../submit";

export default async function ActivatePage() {
  const user = await (async () => {
    try {
      return await verifiedIdentity(await createClient());
    } catch {
      return null;
    }
  })();
  if (!user) redirect("/auth/login?status=invalid");
  return (
    <>
      <h1 className="text-2xl font-bold">Aktivoi käyttäjätili</h1>
      <p>Aseta vähintään 12 merkin salasana. Kirjaudut sen jälkeen sisään uudelleen.</p>
      <form action="/auth/password" method="post" className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="password" className="block text-sm font-medium">
            Uusi salasana
          </label>
          <input
            className="bg-background min-h-11 w-full rounded-md border px-3 focus-visible:outline-2"
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="confirm" className="block text-sm font-medium">
            Salasana uudelleen
          </label>
          <input
            className="bg-background min-h-11 w-full rounded-md border px-3 focus-visible:outline-2"
            id="confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
          />
        </div>
        <AuthSubmit>Aseta salasana</AuthSubmit>
      </form>
    </>
  );
}
