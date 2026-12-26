import Link from "next/link";

export function WorkspaceFailure() {
  return (
    <section role="alert" className="space-y-4 rounded-md border p-5">
      <h1 className="text-xl font-semibold">Työtilaa ei voitu avata</h1>
      <p>
        Istuntoa tai tietoja ei voitu varmentaa. Tarkista yhteys ja yritä uudelleen. Jos ongelma jatkuu, ota yhteys
        ylläpitoon.
      </p>
      <div className="flex flex-wrap gap-4">
        <Link className="underline" href="/workspace">
          Yritä uudelleen
        </Link>
        <Link className="underline" href="/auth/login">
          Kirjaudu sisään
        </Link>
      </div>
    </section>
  );
}

export function Breadcrumb({ current }: { current?: string }) {
  return (
    <nav aria-label="Murupolku">
      <ol className="flex flex-wrap gap-2 text-sm">
        <li>
          {current ? (
            <Link className="underline" href="/workspace">
              Työtila
            </Link>
          ) : (
            <span aria-current="page">Työtila</span>
          )}
        </li>
        {current && (
          <li>
            <span aria-hidden="true">/ </span>
            <span aria-current="page">{current}</span>
          </li>
        )}
      </ol>
    </nav>
  );
}
