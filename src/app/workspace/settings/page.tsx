import Link from "next/link";

import { ThemeToggle } from "@/app/foundation/theme-toggle";
import { PageHeader } from "@/components/ghoulhouse/patterns";
import { workspaceContext } from "@/lib/workspace/server";

import { WorkspaceFailure } from "../context-view";

export default async function SettingsPage() {
  if (!(await workspaceContext().catch(() => null))) return <WorkspaceFailure />;
  return (
    <>
      <PageHeader title="Asetukset" description="Hallitse salasanaa ja tämän selaimen ulkoasua." />
      <Link className="inline-flex min-h-11 items-center underline" href="/auth/change-password">
        Vaihda salasana
      </Link>
      <section className="space-y-4 rounded-md border p-5">
        <h2 className="text-lg font-semibold">Ulkoasu</h2>
        <p>
          Teema tallentuu tähän selaimeen ja synkronoituu saman selaimen välilehtien välillä. Se ei ole tilikohtainen
          tallennettu näkymä.
        </p>
        <div className="[&_button]:min-h-11 [&_button]:rounded-md [&_button]:border [&_button]:px-4">
          <ThemeToggle />
        </div>
      </section>
    </>
  );
}
