import Link from "next/link";

import { workspaceContext } from "@/lib/workspace/server";

import { Breadcrumb, WorkspaceFailure } from "./context-view";

export default async function WorkspacePage() {
  const context = await workspaceContext().catch(() => null);
  if (!context?.active) return <WorkspaceFailure />;
  return (
    <>
      <Breadcrumb />
      <h1 className="text-2xl font-bold">Työtila</h1>
      <p role="status">Nykyinen organisaatio: {context.active.name}</p>
      <Link className="inline-flex min-h-11 items-center underline" href="/auth/select-organization">
        Vaihda organisaatio
      </Link>
      <p>Liiketoimintatyönkulut eivät vielä ole käytössä tässä versiossa.</p>
    </>
  );
}
