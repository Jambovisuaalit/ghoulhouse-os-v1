# FRONTEND_SHELL_FINISH_V1

## Hyväksytty rajaus

Käyttöliittymärungon viimeistely PR #5:n (`94f7fedfc627d523839e234f4c5187d212768f8c`) päälle erillisessä `feat/frontend-shell-polish-v1`-haarassa. Ei kaikkien moduulien liiketoimintanäkymiä, tuotantotietokantaa, autentikoinnin käyttöönottoa tai tuotantojulkaisua. Pohjan mobiilinavigaatio-, fokus- ja välilehtiteemakorjaukset säilyvät.

## Toteutettu

- Nykyisen lucide-react-riippuvuuden moduulikuvakkeet yhteisessä ModuleIcon-komponentissa; samat kuvakkeet navigaatiossa, hakutuloksissa ja moduulikorteissa. Ei uusia paketteja tai shadcn-wrapperien muutoksia.
- Supistetun työpöytänavigaation näkyvät selitteet hoverilla ja näppäimistöfokuksella; Escape piilottaa selitteen. Linkin saavutettava nimi ei riipu selitteestä. Ei pelkkiä numeroita tunnisteina.
- Suomenkielinen termistö: Koulutus, Juridiikka ja vaatimustenmukaisuus. Moduulien nykyiset index-ankkurit säilyvät, joten nimet eivät riko tallennettuja moduulilinkkejä.
- Paikallinen moduulihaku: kirjainkoosta, reunaväleistä ja ääkkösten tarkkeista riippumaton nimihaku, tulosten määrä, tyhjätila ja nollaus. Ei asiakas-/liiketoimintahakua, verkkopyyntöä tai queryn tallennusta.
- Hakutuloksen valinta siirtyy olemassa olevaan nimettyyn moduuliosioon ja kohdistaa siihen fokuksen. Ctrl/Meta/Shift/Alt-linkkitoiminnot säilyvät. Kaikki osiot pysyvät DOM:ssa, joten sivupalkki ja suorat ankkurit toimivat myös haun ollessa täytetty.
- Toistuva esittelytaulukko poistettu. Hakutuloksia näytetään vain hakusanalla; muuten näkymässä on yksi suunniteltujen moduulien luettelo kortteina.
- Ympäristöä arvaileva KEHITYSYMPÄRISTÖ korvattu käyttöliittymän esikatselumerkinnällä. Tilat ovat rehellisesti Suunnitteilla, eikä käyttöliittymä lupaa tallennusta tai valmiita työnkulkuja.
- Pitkät suomalaiset moduulinimet taittuvat korteissa, navigaatiossa ja hakutuloksissa. Semanttiset h1/h2/h3-otsikot, nimetty moduuliosio ja hakuohje/tulos-livealue.
- Foundationin gh-os-theme ohjaa nyt myös olemassa olevaa yhteisten CSS-komponenttien dark-luokkaa, data-theme-modea ja color-schemeä sekä alkulatauksessa että vaihdossa/välilehtitapahtumassa. Nykyinen gh-os-theme-tallennus säilyy. Tämä ei ole kaikkien pohjatempleitin käyttämättömien preference-APIen refaktorointi eikä uusi järjestelmä-/OS-teemavalinta.

## Testit

Paikalliset tarkistukset Node 26.15.1:llä:

- lint, koko check, next typegen / tsc ja production-build. Yksi ennestään tunnettu highlighterin array-index-key-varoitus säilyy; sääntöjä ei heikennetty.
- npm audit --audit-level=low: 0 ilmoitettua haavoittuvuutta. Riippuvuuksia tai lockfilea ei muutettu.
- `scripts/foundation-browser-qa.cjs`: aiempi 13 ankkurin navigaatio/fokus/current, teema, supistus, redirectit ja 404; lisäksi toimiva nimihaku, ääkkösnormalisointi, nollausfokus, ei tuloksia, suomenkieliset nimet, 13 SVG-kuvaketta, fokusselite ja sen Escape sekä yhteinen dark/color-scheme.
- Sama entrypoint kutsuu `scripts/mobile-navigation-theme-qa.cjs`: pienet mobiilit, landscape, tabletti, sulkeminen/Escape, kohdefokus, historia, breakpointit, välilehtisynkronointi sekä estetty luku-/kirjoitustallennus. Välilehtitesti tarkistaa nyt myös yhteisen dark-luokan.
- `scripts/design-system-qa.cjs`: neljä kokoa (1920×1080, 768×1024, 390×844 ja 320×800) × kaksi teemaa × neljä näkymätilaa (oletus, tuotanto-hakutulos, pitkä juridiikka-hakutulos ja ei osumia). Yhteensä 32 axe-yhdistelmää sekä vaakaylivuodon tarkistus. Automaattinen testi ei ole täydellinen WCAG-hyväksyntä.

Selaintestiajurina käytetään nykyisen projektin tapaan erillistä Playwright 1.58.2 / axe-core 4.10.3 -asennusta; `PLAYWRIGHT_MODULE` ja `AXE_SCRIPT` osoittavat paikallisen ajurin asennukseen. Sandboxissa Chromiumin Ubuntu 24 -yhteensopiva jakelu, koska Playwright-versio ei tunnista Ubuntu 26:ta. Ei tuotanto-URL:ien kutsumista testisandboxista.

## Muutetut tiedostot

- `src/app/foundation/module-icon.tsx`, `module-search.tsx` – jaetut kuvakkeet ja paikallinen haku.
- `src/app/foundation/page.tsx`, `sections.ts`, `components.tsx` – suunnittelunäkymä, nimistö ja saavutettavat moduuliotsikot.
- `src/app/foundation/workspace-shell.tsx`, `foundation.css` – kuvakkeet, selitteet ja responsiivinen taitto.
- `src/app/foundation/theme-toggle.tsx`, `src/app/layout.tsx` – näkyvän teeman ja yhteisten CSS-teemamerkkien synkronointi.
- `scripts/foundation-browser-qa.cjs`, `mobile-navigation-theme-qa.cjs`, `design-system-qa.cjs` – käyttäytymis-/saavutettavuusregressiot.
- Tämä raportti.

## Julkaisu ja avoimet rajat

Uusi PR kohdistetaan `fix/mobile-navigation-theme-sync`-haaraan, ei mainiin. Koodi julkaistaan esikatseluun ja täsmällinen PR-head varmennetaan selaimessa ennen valmistumisraporttia. Lopullisen previewn linkki, commit ja todennetut toiminnot kirjataan PR-kuvaukseen; tätä tiedostoa ei käytetä ennakollisena väitteenä jo tehdystä preview-testistä.

Nykyisen workflow'n polkusuodattimet eivät automaattisesti kata tätä UI-PR:ää. Paikalliset testit ja Vercelin onnistunut deploy eivät ole sama asia kuin koko hosted CI:n ajo. Workflow-oikeusrajoitus on aiemmissa tehtävissä tunnistettu; sitä ei kierretä tässä.

Native iOS/Safari, kaikki ruudunlukijayhdistelmät, monikielisyys ja todelliset ERP-tehtävät eivät kuulu varmennettuun kattavuuteen. Moduulien sisältö, datan tyhjä/lataus/virhetilat ja tietokantarajapinnat odottavat hyväksyttyjä liiketoimintamäärittelyjä. Tässä ei lisätä tekaistuja KPI-lukuja tai toimintapainikkeita.

**GO rajatun esikatselurungon katselmointiin**, kun paikalliset tarkistukset ja exact-head-preview on varmistettu. **Ei väitettä valmiista ERP:stä eikä lupaa main-mergeen tai tuotantopromootioon.** Seuraava pienin tehtävä on tämän rajatun työn hyväksyntä; sen jälkeen hyväksytty ensimmäisen liiketoimintapolun määrittely, ei kaikkien moduulien yhtäaikainen arvailu.
