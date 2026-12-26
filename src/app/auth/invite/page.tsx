import Link from "next/link";

import { inviteSchema } from "@/lib/auth/forms";

import { AuthSubmit } from "../submit";

export default async function InvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string }>;
}) {
  const params = await searchParams;
  const invite = inviteSchema.safeParse(params);
  if (!invite.success || (params.type && params.type !== "invite")) {
    return (
      <>
        <h1 className="text-2xl font-bold">Virheellinen kutsu</h1>
        <p>Pyydä uusi kutsu ylläpidolta.</p>
        <Link href="/auth/login">Kirjautumiseen</Link>
      </>
    );
  }
  return (
    <>
      <h1 className="text-2xl font-bold">Hyväksy kutsu</h1>
      <p>Vahvista kutsusi jatkaaksesi salasanan asettamiseen. Kutsulinkki on kertakäyttöinen.</p>
      <form action="/auth/confirm" method="post">
        <input type="hidden" name="token_hash" value={invite.data.token_hash} />
        <AuthSubmit>Hyväksy kutsu</AuthSubmit>
      </form>
    </>
  );
}
