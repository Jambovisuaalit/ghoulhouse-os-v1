import Link from "next/link";
import { redirect } from "next/navigation";

import { WorkspaceFailure } from "@/app/workspace/context-view";
import { workspaceContext } from "@/lib/workspace/server";

export default async function PendingPage() {
  const context = await workspaceContext(false).catch(() => null);
  if (!context) return <WorkspaceFailure />;
  if (context.organizations.length) redirect("/auth/select-organization");
  return (
    <>
      <h1 className="text-2xl font-bold">Jäsenyys odottaa hyväksyntää</h1>
      <p>
        Sinulla ei ole aktiivista jäsenyyttä aktiivisessa organisaatiossa. Ota yhteys organisaation ylläpitoon. Et voi
        hyväksyä jäsenyyttäsi itse.
      </p>
      <Link className="block underline" href="/auth/pending">
        Tarkista jäsenyys uudelleen
      </Link>
      <form action="/auth/logout" method="post">
        <button className="min-h-11 rounded-md border px-4" type="submit">
          Kirjaudu ulos
        </button>
      </form>
    </>
  );
}
