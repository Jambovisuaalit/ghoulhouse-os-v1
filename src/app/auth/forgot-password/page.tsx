import Link from "next/link";

import { AuthSubmit } from "../submit";

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { sent } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-bold">Palauta salasana</h1>
      <p>Kirjoita käyttäjätilisi sähköpostiosoite. Julkista rekisteröitymistä ei ole.</p>
      {sent === "true" && (
        <p role="status">
          Jos osoitteeseen voidaan lähettää palautusviesti, saat siihen ohjeet. Tarkista myös roskaposti. Jos viestiä ei
          tule, ota yhteys ylläpitoon.
        </p>
      )}
      <form action="/auth/recover" method="post" className="space-y-4">
        <label className="block text-sm font-medium" htmlFor="email">
          Sähköposti
        </label>
        <input
          id="email"
          name="email"
          autoComplete="email"
          type="email"
          required
          maxLength={254}
          className="bg-background min-h-11 w-full rounded-md border px-3"
        />
        <AuthSubmit>Lähetä palautusohjeet</AuthSubmit>
      </form>
      <Link className="block underline" href="/portal/sign-in">
        Takaisin asiakasportaalin kirjautumiseen
      </Link>
      <Link className="block underline" href="/login">
        Takaisin sisäisen työtilan kirjautumiseen
      </Link>
    </>
  );
}
