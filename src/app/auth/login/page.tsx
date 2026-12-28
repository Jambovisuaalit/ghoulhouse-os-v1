import Link from "next/link";

import { assertInviteOnly } from "@/lib/auth/session";

import { PasswordField } from "../password-field";
import { AuthSubmit } from "../submit";

const messages: Record<string, string> = {
  password_change_unconfirmed:
    "Salasana muuttui, mutta kaikkien istuntojen perumista ei voitu vahvistaa. Tämän selaimen istunto poistettiin. Kirjaudu uudella salasanalla tai pyydä palautuslinkki. Ota yhteys ylläpitoon.",
  password_changed: "Salasana vaihdettiin. Kirjaudu uudelleen uudella salasanalla.",
  reset: "Salasana vaihdettiin. Kirjaudu sisään uudella salasanalla.",
  invalid: "Kirjautuminen tai kutsun vahvistaminen ei onnistunut. Tarkista tiedot tai pyydä uusi kutsu ylläpidolta.",
  session: "Kirjaudu sisään jatkaaksesi. Istunto voi olla vanhentunut tai käyttöoikeus puuttuu.",
  activated: "Salasana on asetettu. Kirjaudu sisään uudella salasanallasi.",
  signedout: "Olet kirjautunut ulos tästä selaimesta.",
  logout_unconfirmed:
    "Paikallinen istunto poistettiin. Palvelimen uloskirjautumista ei voitu vahvistaa. Ota tarvittaessa yhteys ylläpitoon.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const available = await assertInviteOnly().then(
    () => true,
    () => false,
  );
  return (
    <>
      <h1 className="text-2xl font-bold">Kirjaudu sisään</h1>
      <p className="text-muted-foreground text-sm">Sisäinen työtila. Käyttäjätilin saa vain ylläpidon kutsulla.</p>
      {status && Object.hasOwn(messages, status) && messages[status] && (
        <p role="status" className="text-sm">
          {messages[status]}
        </p>
      )}
      {(status === "reset" || status === "activated") && (
        <Link className="block rounded-md border p-3 font-semibold underline" href="/portal/sign-in">
          Kirjaudu asiakasportaaliin uudella salasanalla
        </Link>
      )}
      {!available && <p role="alert">Kirjautumispalvelu ei ole käytettävissä. Ota yhteys ylläpitoon.</p>}
      <form action="/auth/sign-in" method="post" className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="email" className="block text-sm font-medium">
            Sähköposti
          </label>
          <input
            className="bg-background min-h-11 w-full rounded-md border px-3 focus-visible:outline-2"
            autoComplete="username"
            id="email"
            name="email"
            type="email"
            maxLength={254}
            required
            disabled={!available}
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="password" className="block text-sm font-medium">
            Salasana
          </label>
          <PasswordField id="password" autoComplete="current-password" disabled={!available} />
        </div>
        <AuthSubmit disabled={!available}>Kirjaudu sisään</AuthSubmit>
      </form>
      <Link className="block underline" href="/auth/forgot-password">
        Unohtuiko salasana?
      </Link>
      <p className="text-muted-foreground text-sm">Vanhentunut kutsu? Pyydä uusi kutsu ylläpidolta.</p>
    </>
  );
}
