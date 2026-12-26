import Link from "next/link";

import { inviteSchema } from "@/lib/auth/forms";

import { PasswordField } from "../password-field";
import { AuthSubmit } from "../submit";
export default async function InvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string; activate?: string }>;
}) {
  const params = await searchParams;
  const invite = inviteSchema.safeParse(params);
  if (!invite.success || (params.type !== undefined && params.type !== "invite"))
    return (
      <>
        <h1 className="text-2xl font-bold">Virheellinen kutsu</h1>
        <p>Kutsu puuttuu tai on virheellinen. Pyydä uusi kutsu ylläpidolta.</p>
        <Link href="/login">Kirjautumiseen</Link>
      </>
    );
  return (
    <>
      <h1 className="text-2xl font-bold">Hyväksy kutsu ja aktivoi käyttäjätili</h1>
      <p>
        Aseta 12–128 merkin salasana. Kutsun tarkoitus, voimassaolo ja kertakäyttöisyys tarkistetaan tallennuksessa.
        Kirjaudut tämän jälkeen salasanalla.
      </p>
      <form action="/auth/password" method="post" className="flex flex-col gap-4">
        <input type="hidden" name="token_hash" value={invite.data.token_hash} />
        <input type="hidden" name="type" value="invite" />
        <label htmlFor="password">Uusi salasana</label>
        <PasswordField id="password" autoComplete="new-password" minLength={12} />
        <label htmlFor="confirm">Salasana uudelleen</label>
        <PasswordField id="confirm" autoComplete="new-password" minLength={12} />
        <AuthSubmit>Hyväksy kutsu ja aseta salasana</AuthSubmit>
      </form>
    </>
  );
}
