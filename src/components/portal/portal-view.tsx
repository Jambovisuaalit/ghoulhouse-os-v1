import { portalFields, portalSections } from "@/lib/portal/registry";
export function PortalView({ section }: { section: string }) {
  const title = portalSections.find((x) => x[0] === section)?.[1];
  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p role="status">Asiakastietolähde ei ole käytössä.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {(portalFields[section] ?? []).map((label) => (
          <section key={label} className="bg-card rounded-xl border p-5">
            <h2 className="font-semibold">{label}</h2>
            <p>Ei saatavilla</p>
          </section>
        ))}
      </div>
      {section === "approvals" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <button disabled type="button" className="min-h-12 rounded border">
            Hyväksy versio
          </button>
          <button disabled type="button" className="min-h-12 rounded border">
            Pyydä korjausta
          </button>
        </div>
      )}
      {section === "upload" && (
        <button disabled type="button" className="min-h-12 rounded border px-4">
          Lähetä materiaaleja
        </button>
      )}
      {section === "support" && (
        <button disabled type="button" className="min-h-12 rounded border px-4">
          Uusi palvelupyyntö
        </button>
      )}
    </section>
  );
}
