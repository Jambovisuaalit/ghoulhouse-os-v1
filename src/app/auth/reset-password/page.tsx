import Link from "next/link";

import { inviteSchema } from "@/lib/auth/forms";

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
        <label className="block text-sm font-medium" htmlFor="password">
          Uusi salasana
        </label>
        <input
          className="bg-background min-h-11 w-full rounded-md border px-3"
          id="password"
          name="password"
          autoComplete="new-password"
          type="password"
          minLength={12}
          maxLength={128}
          required
        />
        <label className="block text-sm font-medium" htmlFor="confirm">
          Salasana uudelleen
        </label>
        <input
          className="bg-background min-h-11 w-full rounded-md border px-3"
          id="confirm"
          name="confirm"
          autoComplete="new-password"
          type="password"
          minLength={12}
          maxLength={128}
          required
        />
        <AuthSubmit>Vaihda salasana</AuthSubmit>
      </form>
      <Link className="block underline" href="/auth/forgot-password">
        Pyydä uusi palautuslinkki
      </Link>
    </>
  );
}
