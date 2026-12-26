# GH_OS_COMMERCIAL_ENGINE_PERSISTENCE_AND_INTEGRATION_V1

## Rajaus ja varmennettu lähtö

Pohja: `release/gh-os-mvp-consolidation-rc1`, commit `beeb7dde9691e3471da919faca2bd65625610290` / PR #21. Nykyinen kaupallinen sivu käytti staattista Growth Pilot -korttia, havainnollista laskuria ja tallennuksetonta wizardia. Kuuden migraation CRM-master ja myyntimahdollisuusmalli olivat jo olemassa. Työ tehdään haarassa `feat/commercial-persistence-v1`, ei mainissa. Muita liiketoimintamoduuleita ei rakenneta rinnakkain.

Ei tuotantokytkentää, tuotantomigraatiota, live-Auth-muutosta tai Vercel Authenticationin heikentämistä. Lähdekoodin staattisia hintoja, verokantoja tai sopimusehtoja ei kopioida tietokannan julkaistuksi hinnastoksi.

## Toteutettu ketju

**Sama crm_companies-yritystietue → oma ajantasaisesti hyväksytty sales_opportunity → julkaistu katalogi/hinnastoversio → muuttumaton tarjousversio → riippumaton sisäinen hyväksyntä → sopimusluonnos.**

Tarjouksen hyväksynnän merkitystä ei laajenneta asiakkaan hyväksynnäksi. Sopimusluonnos ei ole allekirjoitettu sopimus eikä käynnistä asiakkuutta, laskutusta, toimitusta tai ulkoista viestintää. Nämä ovat erillisiä liiketoimintapäätöksiä ja integraatioita.

## Tietomalli ja versioitu migraatio

Uusi ehdokas `supabase/migrations/20261226111500_commercial_engine_v1.sql`; **ei ajettu mihinkään remote-ympäristöön**. Manifestin versiojärjestys/tiiviste ja testikatalogista generoidut TypeScript-tyypit päivitetään. Kuuden vanhan SQL-tiedoston tavut säilyvät muuttumattomina. Migraatiotiedoston nimi on käsin valittu versio, ei väite live-ledgerista tai CLI-generoinnista.

| Taulu | Sisältö ja eheys |
|---|---|
| commercial_catalog_versions | org, code/version (yksilöllinen organisaatiossa), ehdot, luoja, aika. Uusi tuote-, ehto- tai hintaversio tarkoittaa uutta katalogiversiota |
| commercial_products | katalogiversioon kuuluvat koodi, nimi, kuvaus, yksikkö, kokonaiset nettohintasentit ja nimenomainen verokanta basis pointseina. Ei oletusveroa/hintaa |
| commercial_catalog_releases | katalogin/hinnaston julkaisu, hyväksyjä, aika. Tarjouksia vain julkaistusta versiosta |
| commercial_offers | org, canonical company FK, opportunity FK samaan yritykseen, katalogiversio, tarjousversio ja previous_id, title, pysyvä sisältö-/ehto-/hintasnapshot, senttisummat, tekijä, aika, idempotenssiavain |
| commercial_offer_approvals | täsmällisen tarjousversion sisäinen hyväksyntä, riippumaton tekijä ja perustelu. Ei muokattavaa status-lippua |
| commercial_contract_drafts | hyväksytty tarjousversion FK, canonical company FK, täsmälleen sama snapshot, tekijä ja aika. Unique(org,offer_id) estää kaksoismuodostuksen |

Kaikissa tauluissa RLS ja vähimmät grantit. API:lla vain SELECT + vaaditut RPC-executet, ei suoria INSERT/UPDATE/DELETE-granteja. Taulut eivät muodosta toista yritysrekisteriä: nimi/Y-tunnus asiakirjan snapshotissa on tarkoituksellinen historiallinen asiakirjakopio, ei päivitettävä asiakasmaster.

Tuote- ja hinnastoversiointi jakavat tässä rajatussa toteutuksessa saman julkaisutunnisteen. Erillinen moni-valuuttainen hinnasto, alennussäännöt, osalaskutus, toistuva laskutus ja verolainsäädännön automaattinen luokittelu eivät sisälly toteutukseen.

## RPC ja käyttöoikeudet

- `gh_commercial_catalog`: sales.read + management.write, validoitu 1–50 tuotetta, atominen uusi katalogiversio tuotteineen.
- `gh_commercial_release`: samat oikeudet, täsmällisen katalogin julkaisu; toisto ei lisää uutta julkaisua.
- `gh_commercial_offer`: sales.read + sales.create, oma aktiivinen mahdollisuus ja yritys sekä nykyinen gh_crm_ready-kelpoisuus, julkaistu katalogi. Palvelin hakee tuotteen hinnan; selain ei toimita totuudeksi hyväksyttävää summaa. Lukittu mahdollisuus serialisoi versiot; previous_id:n on oltava juuri viimeisin tarjousversio. Pyyntöavaimen toisto palauttaa alkuperäisen tarjouksen eikä muuta sitä (sticky request-key; muuttuneeseen sisältöön uusi avain).
- `gh_commercial_approve`: sales.read + management.write, hyväksyjä eri henkilö kuin laatija. Tarkistaa viimeisimmän version, yritysrevision, nykyisen kelpoisuuden ja mahdollisuuden vastuun/vaiheen. Tämä fail-closed eriytys on käyttöönotossa vahvistettava valtuutuspolitiikka, ei todiste asiakkaan hyväksynnästä.
- `gh_commercial_contract`: sales.read + management.write, vain viimeisin sisäisesti hyväksytty ja yhä kelvollinen versio. Tallentaa snapshotin atomisesti ja idempotentisti. Myöhempää tarjousversiota ei luoda jo muunnetulle mahdollisuudelle: jatkosopimusprosessi tarvitsee erillisen suunnittelun.

RPC:t ovat kiinteästi rajattuja SECURITY DEFINER -funktioita, joiden search_path on tyhjä ja kaikki kohteet skeemakvalifioituja. Ne tarkistavat Auth-subjektin ja olemassa olevan caller-bound permission-predikaatin ennen mitään privilege-korotettua hakua. Sovellus ei käytä service-role-avainta. Julkinen/anon/service_role-execute on poistettu. Tekninen ylläpito ei peri myynti-/talous-/HR-oikeuksia.

Yritys- ja mahdollisuusrivien lukitus suojaa kelpoisuutta ja versiointia. Moni-istuntoisen aidon PostgreSQL/Supabase-pinon kilpailutilanteita ei väitetä katetuiksi PGlitellä. Katalogit ovat luontihetkestä append-only API:lle; muokkaus tehdään uutena versiona, ei julkaistun hinnan muuttamisena.

## Laskenta ja puuttuvat liiketoimintapäätökset

- EUR, kokonaiset senttihinnat, kokonaismäärä 1–9999, enintään 50 riviä. Rahalaskenta PostgreSQL bigint -aritmetiikalla raja-arvojen sisällä.
- Verokanta syötetään nimenomaisesti katalogituotteelle (100 bp = 1 %); mitään 25,5 %:n oletusta ei tehdä.
- **Ehdotettu v1-laskentapolitiikka:** rivikohtainen ei-negatiivisen ALV:n pyöristys lähimpään senttiin, puolikas ylöspäin. Menetelmä on snapshotissa `line_half_up_v1` ja näkyy lomakkeella/PDF:ssä. Tämä on toteutettu ehdotus, joka vaatii omistajan hyväksynnän ennen käyttöönottoa; se ei väitä kattavansa kaikkia vero-/laskutussääntöjä.
- Hinnat, verokannat, määräyksiköt ja sopimusehdot tarvitsevat todellisen hyväksytyn katalogikonfiguraation. Migraatio ei seedaa niitä. Testien hinnat/ehdot ovat synteettisiä, eivät tuotantotuotteita.

## PDF

Palvelimen `/workspace/commercial/pdf?id=<offer>` generoi oikean PDF:n `pdf-lib@1.17.1`-kirjastolla vain tenant-rajatusta tallennetusta snapshotista. `?kind=contract&id=<draft>` lukee sopimusluonnoksen tarjousviitteen ja saman pysyvän version. Jokainen lataus varmentaa SSR-identiteetin, aktiivisen organisaation ja sales.read:n. Vierasta/puuttuvaa kohdetta ei paljasteta. Vastaukset private/no-store, nosniff ja kiinteästä UUID:sta muodostettu turvallinen latausnimi.

PDF erottaa tarjousluonnoksen, sisäisesti hyväksytyn tarjouksen ja **EI ALLEKIRJOITETTU** -sopimusluonnoksen. Versio, yrityksen nimi/Y-tunnus, rivi-/kokonaissummat ja ehdot tulevat snapshotista. Ei remote-fontteja, HTML-renderöintiä, ulkoisia kuvia tai verkkohakuja. Pitkät tekstit rivittyvät ja sivuttuvat. Snapshotin sama sisältö/tila tuottaa deterministiset PDF-tavut.

Rajoitus: nykyinen v1 käyttää PDF:n Helvetica/WinAnsi-merkistöä, joka tukee suomea mutta ei kaikkia Unicode-merkkejä. Tukematon merkki estää PDF:n 422-vastauksella; sopimussisältöä ei typistetä tai korvata hiljaa. Unicode-fontin upotus, PDF/A, allekirjoitukset, saavutettava tagged-PDF ja pysyvä PDF-objektivarasto ovat erillisiä kehitys-/hyväksyntäportteja. Tallennettu asiakirjatotuus on muuttumaton snapshot; erillistä binääri-PDF:ää ei tallenneta objektivarastoon tässä versiossa.

Lähde: pdf-lib 1.17.1:n asennetut tyypit sekä https://pdf-lib.js.org/docs/api/classes/pdfdocument ja version README https://raw.githubusercontent.com/Hopding/pdf-lib/v1.17.1/README.md (standard-fonttien merkistöraja).

## Käyttöliittymän kytkentä

Nykyiset katalogi/hinnasto/tarjous/generaattori/hyväksyntä/sopimusreitit käyttävät yhteistä `PersistentCommercial`-palvelinkomponenttia. Vanhaa esikatselulaskuria ei enää käytetä pysyvän tarjouksen luontiin. Sama SSR-client ja workspaceMutation suojaavat Originin, koon, jäsenyyden ja oikeudet; RPC tarkistaa rajat uudelleen. Virheistä ei tuoteta onnistumisilmoitusta.

Managerin katalogi- ja tarjousrivilomakkeet käyttävät tässä MVP:ssä eksplisiittisiä JSON-rivejä. Tämä on toimiva mutta tekninen käyttöliittymä, ei valmis nopeatempoinen myyjän rivieditori. Listat on rajattu 100 katalogiin/tarjoukseen/sopimukseen ja 500 tuotteeseen; rajat näkyvät. Täysi sivutus/suodatus, ennen-tallennusta PDF-esikatselu ja visuaalinen tarjousversioiden rinnakkaisvertailu eivät ole valmiita. Tallennetut versiot voi avata PDF:nä erikseen.

## Eristetty testaus ja ympäristöeste

- Tiimin hallitut resurssit luettiin `vercel integration list ghoulhouse-os-v1` -komennolla: ei resursseja. `vercel connect list --scope ghoulhouse` näyttää Supabase-yhteyden **eri projektiin**, ei tähän sovellukseen. Sen tunnuksia ei haettu tai käytetty.
- Sandboxissa ei ole Docker/Podman-ajuria tai Docker-socketia. Todellisen paikallisen Supabase-pinon käynnistys ei siksi ole käytettävissä tässä ympäristössä.
- **Aito erillinen Supabase-varmennus: BLOCKED.** Tarvitaan nimetty ja hyväksytty testiympäristö sekä hallittu yhteys. Käyttäjä syöttää tarvittavat avainarvot itse hyväksyttyihin ympäristöasetuksiin; tunnuksia ei pyydetä keskusteluun tai lähdekoodiin.
- SQL/RLS/PK/FK/RPC-testit ajetaan erillisessä PGlite/PostgreSQL-tietokannassa, eivät Supabase/GoTrue/PostgRESTissä. Testiadapteri elää vain tests-hakemistossa; sitä ei importoida src-koodiin tai julkaista kirjautumisohituksena.
- Kaksivaiheinen Playwright käyttää oikeaa Next production-buildia ja oikeaa SQL-persistenceä. Phase1 luo/julkaisee katalogin, luo tarjouksen, tarkistaa summan ja oman hyväksynnän eston sekä lataa parseoituvan PDF:n. Vaiheiden välillä **eri arvioijan authenticated-SQL-istunto käyttää samaa julkista approve-RPC:tä**. Phase2 varmentaa hyväksynnän, muodostaa sopimusluonnoksen kahdesti (yksi tietue), lataa parseoituvan PDF:n ja tarkistaa mobiili-/desktop-axe/reflow-tilat. Tämä ei väitä arvioijan toimineen toisen selaimen aidolla Supabase-JWT:llä.

## Käyttöönotto ja palautus

**NO-GO tuotantoon.** Ennen käyttöönottoa: hyväksytyt hinnat/ehdot/vero-/pyöristyspolitiikka ja hyväksyntävaltuudet; seitsemän version clean replay ja upgrade oikeassa Supabase-testissä; kahden oikean käyttäjän JWT/REST/SSR-/tenant-testit; rinnakkaiset versiointi/hyväksyntä/sopimuspyynnöt; PDF-merkkistö ja juridisen asiakirjan hyväksyntä; backup/restore-harjoitus; erillinen migraatio- ja julkaisulupa.

Palautus ei poista tarjouksia tai hyväksyntähistoriaa. Keskeytä kaupalliset kirjoitukset tai palauta sovellusversio; append-only-taulut ja RLS jätetään turvallisesti voimaan. Ei destructive down -migraatiota tai väitettä automaattisesta transaktion ulkopuolisen dokumenttijakelun perumisesta. Todellinen DB-palautus vain testatun operaattorisuunnitelman mukaan.

Koko tehtävää ei merkitä valmiiksi ennen aidon erillisen Supabase-varmennuksen toteutumista. Paikalliset tulokset ja julkaistun commitin hosted-tarkistusten tarkka kattavuus raportoidaan PR:ssä.


## Toteutunut paikallinen testinäyttö

- `npm run db:test`: **786 SQL-tarkistusta**, seitsemän version ketju vain kertakäyttöiseen PGlite 0.6.4 / PostgreSQL 19.0 -moottoriin. 760 pohjan tarkistusta ja **26 kaupallista tarkistusta**; versiohistorian, vanhentuneen hyväksynnän, suoran DML-ohituksen, hintamanipuloinnin, riippumattoman hyväksynnän, cross-tenant/technical/anon-rajojen, täsmällisen sopimussnapshotin, auditin ja idempotenssin testit läpäisivät.
- `npm run test:commercial`: **4/4** testiä (validointi, parseoituva/deterministinen/monisivuinen PDF, tukemattoman merkin fail-closed, oikea SQL-persistence/versiointi/hyväksyntä/sopimus).
- `npm run test:e2e:commercial`: **2/2** Playwright-vaihetta läpäisi aidolla paikallisella Next production-buildilla ja oikealla SQL-persistencellä, Auth/REST kuitenkin vain loopback-fixtuuri. Phase1:n oma hyväksyntäyritys palauttaa 403; phase2:n toistettu sopimuksen muodostaminen jättää yhden luonnoksen; molemmat PDF:t ladataan ja avataan PDF-parserilla.
- `npm run test:e2e:company`: **1/1 aiempi CRM-työnkulku läpäisi** uuden seitsemännen version kanssa. Vanha esikatselu-wizardin assertio päivitettiin uuden pysyvän näkymän sopimukseen: ilman julkaistua katalogia tarjouspainike on estetty ja hyväksyttäviä katalogioptioita ei ole. Vanhaa CRM:n yritys-/tutkimus-/hyväksyntä-/kieltotestiä ei poistettu.
- `npm run test:auth`: **27/27** aiempaa integraatiotestiä, `test:company`: **4/4** yritysvalidointi-/SDK-/RLS-tapausta läpäisivät.
- Build, tsc, koko repo-check ja lint läpäisevät ilman sääntömuutoksia. Jäljelle jäävät ei-estävät varoitukset ilmoitetaan PR-kuvauksessa, ei piiloteta.
- Sopimusnäkymän axe-matriisi: **4 yhdistelmää**, 1280×800 ja 320×568, vaalea/tumma, 0 rikkomusta ja ei dokumentin vaakaylivuotoa. Ei täydellinen ruudunlukija-/Safari-/WCAG-hyväksyntä.
- Testit tuottivat tarjous-PDF:n, sopimusluonnos-PDF:n ja viisi kaupallisen UI:n PNG:tä paikalliseen test-results-hakemistoon, vain synteettisellä datalla. Ei väitettä visuaalisesti hyväksytystä juridisesta PDF-pohjasta.
- Generoitujen tyyppien drift-tarkistus läpäisi testikatalogia vasten; ei live-tyyppisnapshotin korvaamista. Riippuvuusauditointi: **0 ilmoitettua haavoittuvuutta**. Uusi PDF-kirjasto on lukittu `pdf-lib` 1.17.1, lockfile generoitu npm:llä.

Aidossa Supabase-ympäristössä suorittamista tai uutta native-PG17-kaupallista hyväksyntää ei väitetä. Nykyinen hosted-native-SQL-jobi kattaa kuusi vanhaa migraatiota. Uuden seitsemännen version katalogijobi voi testata eristetyn seitsemän-version ketjun, mutta sen vihreä tulos ei korvaa native-PG17/Auth/PostgREST/E2E-porttia. Uusien commercial-testikomentojen automaattinen hosted-kattavuus on erikseen kirjattava; workflow-tiedostoja ei muutettu tässä työssä.

**GO:** koodin ja migraation katselmointi. **NO-GO:** tuotantoon tai koko tehtävän merkitsemiseen valmiiksi. Seuraava pienin P0 on hyväksytty GhoulHouse-kohtainen erillinen Supabase-testiympäristö ja kahden oikean käyttäjän päästä päähän -hyväksyntä.

## Muutetut tiedostot

- `docs/database/COMMERCIAL_ENGINE_PERSISTENCE_AND_INTEGRATION_V1.md`
- `docs/database/COMMERCIAL_ENGINE_V1.mmd`
- `package-lock.json`
- `package.json`
- `playwright.commercial.config.ts`
- `scripts/commercial-e2e.ts`
- `scripts/database-foundation.mjs`
- `src/app/workspace/commercial/[section]/page.tsx`
- `src/app/workspace/commercial/[section]/persistent-view.tsx`
- `src/app/workspace/commercial/pdf/route.ts`
- `src/app/workspace/commercial/save/route.ts`
- `src/lib/commercial/pdf.ts`
- `src/lib/commercial/persistence.ts`
- `src/lib/workspace/mutation.ts`
- `src/types/database.generated.ts`
- `supabase/migration-manifest.json`
- `supabase/migrations/20261226111500_commercial_engine_v1.sql`
- `supabase/tests/commercial/acceptance.sql`
- `tests/commercial/commercial.test.ts`
- `tests/commercial/workflow.spec.ts`
- `tests/company/database.ts`
- `tests/company/workflow.spec.ts`
