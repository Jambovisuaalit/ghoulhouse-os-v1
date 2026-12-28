import { redirect } from "next/navigation";

import { WorkspaceFailure } from "@/app/workspace/context-view";
import { workspaceContext } from "@/lib/workspace/server";

export default async function WorkspacePage() {
  const context = await workspaceContext(false).catch(() => null);
  if (!context) return <WorkspaceFailure />;
  if (!context.organizations.length) redirect("/auth/pending");
  return (
    <>
      <form action="/auth/logout" method="post">
        <button className="min-h-11 rounded-md border px-3" type="submit">
          Kirjaudu ulos
        </button>
      </form>
      <h1 className="text-2xl font-bold">Valitse työtilan organisaatio</h1>
      <p>
        Näet vain omat aktiiviset jäsenyytesi aktiivisissa organisaatioissa. Valinta tarkistetaan palvelimella uudelleen
        jokaisella pyynnöllä.
      </p>
      {context.organizations.length ? (
        <form action="/workspace/organization" method="post" className="space-y-4 rounded-lg border p-5">
          <label className="block font-medium" htmlFor="organization_id">
            Organisaatio
          </label>
          <select
            id="organization_id"
            name="organization_id"
            defaultValue={context.active?.id ?? ""}
            required
            className="bg-background text-foreground min-h-11 w-full rounded-md border p-2"
          >
            <option value="" disabled>
              Valitse organisaatio
            </option>
            {context.organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
          <button className="bg-primary text-primary-foreground min-h-11 rounded-md px-4" type="submit">
            Vaihda organisaatio
          </button>
        </form>
      ) : (
        <section className="space-y-2 rounded-md border p-5">
          <h2 className="text-lg font-semibold">Ei aktiivisia organisaatiojäsenyyksiä</h2>
          <p>Pyydä organisaation ylläpitoa tarkistamaan jäsenyytesi. Et voi liittyä organisaatioon itse.</p>
        </section>
      )}
      <section role="status" className="space-y-2 rounded-md border p-5">
        <h2 className="text-lg font-semibold">Nykyinen organisaatio</h2>
        <p>{context.active?.name ?? "Organisaatiota ei ole valittu tai aiempi valinta ei ole enää käytettävissä."}</p>
      </section>
      <p className="text-muted-foreground text-sm">
        Organisaation valinta ei itsessään myönnä myynnin, talouden tai henkilöstön oikeuksia. Käytettävissä olevat
        toiminnot määräytyvät jäsenyytesi ja käyttöoikeuksiesi perusteella.
      </p>
    </>
  );
}
