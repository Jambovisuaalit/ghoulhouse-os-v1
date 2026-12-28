import Link from "next/link";
import { redirect } from "next/navigation";

import { verifiedPasswordUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

import { PasswordField } from "../password-field";
import { AuthSubmit } from "../submit";
export default async function ChangePasswordPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await (async () => {
    try {
      return await verifiedPasswordUser(await createClient());
    } catch {
      return null;
    }
  })();
  if (!user) redirect("/login?status=session");
  const { status } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-bold">Vaihda salasana</h1>
      <p>
        Nykyinen salasana varmennetaan palvelimella. Uuden salasanan tulee olla eri kuin nykyinen, 12–128 merkkiä.
        Onnistumisen jälkeen kirjaudut uudelleen kaikilla laitteilla.
      </p>
      {status === "unconfirmed" && (
        <p role="alert">
          Salasananvaihtoa tai istuntojen perumista ei voitu vahvistaa. Tarkista tiedot. Jos salasana jo muuttui,
          kirjaudu uudella salasanalla tai pyydä palautuslinkki.
        </p>
      )}
      <form action="/auth/change-password/complete" method="post" className="flex flex-col gap-4">
        <label htmlFor="current_password">Nykyinen salasana</label>
        <PasswordField id="current_password" autoComplete="current-password" />
        <label htmlFor="password">Uusi salasana</label>
        <PasswordField id="password" autoComplete="new-password" minLength={12} />
        <label htmlFor="confirm">Salasana uudelleen</label>
        <PasswordField id="confirm" autoComplete="new-password" minLength={12} />
        <AuthSubmit>Vaihda salasana</AuthSubmit>
      </form>
      <Link href="/auth/forgot-password">Unohtuiko nykyinen salasana?</Link>
      <Link className="block" href="/workspace/settings">
        Palaa asetuksiin
      </Link>
    </>
  );
}
