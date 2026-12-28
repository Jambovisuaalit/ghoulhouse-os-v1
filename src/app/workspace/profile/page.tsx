import { Feedback, PageHeader } from "@/components/ghoulhouse/patterns";
import { ownProfile } from "@/lib/workspace/context";
import { workspaceContext } from "@/lib/workspace/server";

import { WorkspaceFailure } from "../context-view";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const state = await (async () => {
    try {
      const context = await workspaceContext();
      return { profile: await ownProfile(context.client, context.userId) };
    } catch {
      return null;
    }
  })();
  if (!state) return <WorkspaceFailure />;
  const { saved } = await searchParams;
  return (
    <>
      <PageHeader title="Oma profiili" description="Omat tiedot. Näyttönimen muuttaminen ei muuta käyttöoikeuksia." />
      {state.profile ? (
        <>
          {saved === "true" && <Feedback kind="success">Näyttönimi tallennettiin.</Feedback>}
          <form action="/workspace/profile/save" method="post" className="max-w-lg space-y-4 rounded-lg border p-5">
            <label htmlFor="display_name" className="block font-medium">
              Näyttönimi
            </label>
            <p id="name-help" className="text-sm">
              Näyttönimen tulee sisältää 1–120 merkkiä. Tämä ei muuta organisaatiojäsenyyttä tai käyttöoikeuksia.
            </p>
            <input
              id="display_name"
              name="display_name"
              autoComplete="nickname"
              aria-describedby="name-help"
              defaultValue={state.profile.display_name}
              required
              maxLength={120}
              className="bg-background min-h-11 w-full rounded-md border p-2"
            />
            <button type="submit" className="bg-primary text-primary-foreground min-h-11 rounded-md px-4">
              Tallenna näyttönimi
            </button>
          </form>
        </>
      ) : (
        <p role="status">
          Profiilia ei ole vielä perustettu. Ota yhteys ylläpitoon. Profiilia ei luoda automaattisesti.
        </p>
      )}
    </>
  );
}
