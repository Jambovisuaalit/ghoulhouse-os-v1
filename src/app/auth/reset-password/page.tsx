import Link from "next/link";

import { inviteSchema } from "@/lib/auth/forms";

import { PasswordField } from "../password-field";
import { AuthSubmit } from "../submit";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string }>;
}) {
  const query = await searchParams;
  const token = inviteSchema.safeParse(query);
  if (!token.success || query.type !== "recovery")
    return (
      <>
        <h1 className="text-2xl font-bold">Palautuslinkki ei kelpaa</h1>
        <p>Linkki puuttuu tai on virheellinen. Pyydä uudet palautusohjeet.</p>
        <Link className="underline" href="/auth/forgot-password">
          Pyydä uusi palautuslinkki
        </Link>
      </>
    );
  return (
    <>
      <h1 className="text-2xl font-bold">Aseta uusi salasana</h1>
      <p>
        Käytä 12–128 merkin salasanaa. Palautuslinkki vahvistetaan vasta tallennuksessa. Käytetty tai vanhentunut linkki
        ei anna pääsyä työtilaan.
      </p>
      <form action="/auth/reset-password/complete" method="post" className="space-y-4">
        <input type="hidden" name="token_hash" value={token.data.token_hash} />
        <input type="hidden" name="type" value="recovery" />
        <label className="block text-sm font-medium" htmlFor="password">
          Uusi salasana
        </label>
        <PasswordField id="password" autoComplete="new-password" minLength={12} />
        <label className="block text-sm font-medium" htmlFor="confirm">
          Salasana uudelleen
        </label>
        <PasswordField id="confirm" autoComplete="new-password" minLength={12} />
        <AuthSubmit>Vaihda salasana</AuthSubmit>
      </form>
      <Link className="block underline" href="/portal/sign-in">
        Palaa asiakasportaalin kirjautumiseen
      </Link>
      <Link className="block underline" href="/auth/forgot-password">
        Pyydä uusi palautuslinkki
      </Link>
    </>
  );
}
