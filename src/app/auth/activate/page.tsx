import Link from "next/link";
// invited_at is historical metadata, NOT a password-setting authorization.
export default function ActivatePage() {
  return (
    <>
      <h1>Aktivointilinkki tarvitaan</h1>
      <p>Avaa voimassa oleva henkilökohtainen kutsulinkki. Tavallinen käyttäjäistunto ei oikeuta aktivointiin.</p>
      <Link href="/login">Kirjautumiseen</Link>
    </>
  );
}
