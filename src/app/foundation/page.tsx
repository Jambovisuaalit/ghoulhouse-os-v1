import { sections } from "./sections";

export default function FoundationPage() {
  return (
    <>
      <header className="gh-page-header">
        <p className="gh-eyebrow">KEHITYSYMPÄRISTÖ</p>
        <h1 className="gh-title">Työpöytä</h1>
        <p className="mt-2 text-sm">Käyttöliittymän tekninen perusta. Ei asiakasdataa tai aktiivisia integraatioita.</p>
      </header>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {sections.map((section, index) => (
          <section className="gh-panel scroll-mt-4" id={`module-${index}`} key={section}>
            <h2 className="text-lg font-semibold">{section}</h2>
            <span className="gh-status mt-3">Suunnitteilla</span>
            <p className="mt-3 text-sm">Moduulin toteutus odottaa hyväksyttyä määrittelyä.</p>
          </section>
        ))}
      </div>
      <section className="gh-panel mt-6">
        <h2 className="text-lg font-semibold">Komponenttien esikatselu</h2>
        <label className="mt-4 block text-sm font-medium" htmlFor="gh-search">
          Haku (esikatselu)
        </label>
        <input className="gh-input mt-2" id="gh-search" placeholder="Hae..." type="search" />
        <div className="mt-4 overflow-x-auto">
          <table className="gh-table">
            <caption className="sr-only">Moduulien toteutustila</caption>
            <thead>
              <tr>
                <th scope="col">Moduuli</th>
                <th scope="col">Tila</th>
              </tr>
            </thead>
            <tbody>
              {sections.map((section) => (
                <tr key={section}>
                  <td>{section}</td>
                  <td>Suunnitteilla</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
