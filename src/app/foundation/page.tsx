import Link from "next/link";

import { Panel, Status } from "./components";
import { ModuleIcon } from "./module-icon";
import { ModuleSearch } from "./module-search";
import { sections } from "./sections";

export default function FoundationPage() {
  return (
    <>
      <header className="gh-page-header">
        <p className="gh-eyebrow">KÄYTTÖLIITTYMÄN ESIKATSELU</p>
        <h1 className="gh-title">Työpöytä</h1>
        <p className="mt-2 text-sm">
          Tutustu työtilan rakenteeseen. Moduulien liiketoimintatoiminnot eivät ole vielä käytössä.
        </p>
        <p className="mt-2 text-sm">
          Ei asiakasdataa tai aktiivisia integraatioita. Esikatselussa ei voi tallentaa liiketoimintatietoja.
        </p>
        <Link className="gh-button mt-4 inline-flex items-center" href="/auth/login">
          Kirjaudu työtilaan
        </Link>
      </header>
      <ModuleSearch />
      <section aria-labelledby="modules-heading" className="mt-8">
        <h2 className="text-xl font-semibold" id="modules-heading">
          Suunnitellut moduulit
        </h2>
        <p className="mt-2 text-sm">
          Valitse moduuli navigaatiosta tai haulla. Alla näet kunkin moduulin tämänhetkisen toteutustilan.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {sections.map((section, index) => (
            <Panel id={`module-${index}`} key={section}>
              <h3 className="flex items-center gap-3 text-lg font-semibold" id={`module-${index}-title`}>
                <ModuleIcon index={index} />
                <span className="gh-module-title">{section}</span>
              </h3>
              <Status>Suunnitteilla</Status>
              <p className="mt-3 text-sm">Moduulin sisältö ja työnkulut odottavat hyväksyttyä määrittelyä.</p>
            </Panel>
          ))}
        </div>
      </section>
    </>
  );
}
