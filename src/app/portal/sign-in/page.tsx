import Link from "next/link";

import { assertInviteOnly } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function CustomerSignIn({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const available = await assertInviteOnly().then(
    () => true,
    () => false,
  );
  return (
    <main className="grid min-h-dvh place-items-center bg-[#F7F4EF] p-4 text-[#111111]">
      <section className="w-full max-w-md space-y-6 rounded-xl border border-[#E6DFD5] p-6 sm:p-8">
        <header className="space-y-2">
          <p className="text-xl font-black tracking-tight">GHOULHOUSE</p>
          <h1 className="text-2xl font-bold">Kirjaudu asiakasportaaliin</h1>
          <p className="text-sm">Käytä henkilökohtaisessa kutsussasi ilmoitettua sähköpostiosoitetta.</p>
        </header>
        {status === "access" && (
          <p role="status">
            Nykyisellä tilillä ei ole aktiivista asiakasportaalin käyttöoikeutta. Kirjaudu asiakastilillä tai ota yhteys
            GhoulHouseen.
          </p>
        )}
        {status === "signedout" && <p role="status">Olet kirjautunut ulos.</p>}
        {status === "logout_unconfirmed" && (
          <p role="status">Paikallinen istunto poistettiin, mutta uloskirjautumista ei voitu varmentaa.</p>
        )}
        {status === "invalid" && (
          <p role="alert">Kirjautuminen ei onnistunut. Tarkista tiedot tai ota yhteys ylläpitoon.</p>
        )}
        {!available && <p role="alert">Kirjautumispalvelu ei ole käytettävissä.</p>}
        <form action="/portal/sign-in/submit" method="post" className="space-y-4">
          <label className="block space-y-2">
            <span>Sähköposti</span>
            <input
              name="email"
              type="email"
              autoComplete="username"
              required
              maxLength={254}
              disabled={!available}
              className="min-h-12 w-full rounded-md border border-[#111111] px-3"
            />
          </label>
          <label className="block space-y-2">
            <span>Salasana</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={128}
              disabled={!available}
              className="min-h-12 w-full rounded-md border border-[#111111] px-3"
            />
          </label>
          <button
            type="submit"
            disabled={!available}
            className="min-h-12 w-full rounded-md bg-[#C9282D] font-semibold text-white disabled:opacity-50"
          >
            Kirjaudu sisään
          </button>
        </form>
        <div className="space-y-2 rounded-md border border-[#E6DFD5] p-3 text-sm">
          <p>Ensimmäinen kirjautuminen tai unohtunut salasana?</p>
          <Link className="inline-flex min-h-11 items-center font-semibold underline" href="/auth/forgot-password">
            Aseta tai vaihda oma salasana turvallisesti
          </Link>
          <p>Palautusohje lähetetään vain käyttäjätilisi sähköpostiosoitteeseen.</p>
        </div>
        <a className="text-sm underline" href="mailto:hello@ghoulhouse.fi">
          hello@ghoulhouse.fi
        </a>
      </section>
    </main>
  );
}
