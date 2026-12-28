# GH_OS_COMPANY_MASTER_AND_CRM_V1

## Varmennettu lähdekoodin lähtötilanne

26.12.2026: GitHub main on `e6b33d97bff7659ea63179b5e31bd8fe43f91276` (suojattu frontend-runko). Uusin nimeämällä löydetty UI-haara on `feat/production-ui-finalization-v1` / PR #16, `34a646d01e9f87cd176163d127373357241b32a4`. Siinä on jo toimiva CRM-CRUD ja neljä migraatiota. Avoimet PR #14–15 sisältävät tästä yritysrekisteristä johdetun Revenue Engine -tietomallin ja integraation. Jotta rinnakkaista CRM:ää ei rakenneta, **tämän työn pohja on PR #15:n `773773c8b965940c4aaf48f89ffc122e81959edc`**, haara `feat/company-master-crm-completion-v1`.

Lähtöhaaran viisi migraatiota ja eristetty SQL-testiajuri läpäisivät **726 SQL-tarkistusta** ennen muutoksia. Täysi repository-check ei ollut vihreä; aiemmat auth/UI-/muotoilupuutteet ovat eri työssä. Lähdedokumentit kertovat aiempia live-auditointeja ja operaattorin ajoja, mutta **tässä tehtävässä ei ole luettu tai muutettu live-Supabase-projektia**, sen ledgeria tai dataa. Historiallinen teksti ei ole tämän työn tuore tuotantovarmennus.

## Yksi kanoninen yritys

`crm_companies` on ainoa yritysmaster. `companies` on olemassa oleva SELECT-only security-invoker-alias, ei toinen tallennuspaikka. `crm_contacts` on kanoninen yhteyshenkilö, `company_contacts` viitetaulu. Prospekti, mahdollisuus ja tehtävä viittaavat samaan yritykseen; talous-/HR-tietoja ei kopioida CRM:ään. Intake säilyttää tunnistamattoman lähderivin, ei tekaistua Y-tunnusta tai toista hyväksyttyä asiakasrekisteriä.

Y-tunnus normalisoidaan palvelimella kanoniseen 1234567-1-muotoon (reunavälit/kompakti numeromuoto). Sekä palvelin että PostgreSQL tarkistavat tarkistusnumeron. PostgreSQL:n `unique(organization_id,business_id)` estää duplikaatit myös API-ohituksessa ja kilpailevissa lisäyksissä. CSV-tuonti on rajattu, ei päivitä olemassa olevia yrityksiä eikä poista estoja. Nimien/domainien samankaltaisuudesta ei tehdä automaattista yritysten yhdistämistä.

## Lisämigraatio

`20261226083000_company_master_crm_v1.sql` on uusi **ajamaton ehdokas**. Vanhojen viiden migraation tavut säilyvät. Uusi versio ja SHA-256 lisätään manifestiin. Ei Supabase link/db push -komentoa tai tuotantoajoa. Tiedoston versio on tämän työn nimi, ei väite CLI:n luomasta tai live-ledgeriin kirjatusta versiosta.

| Resurssi | Täydennys | Rajoite / omistajuus |
|---|---|---|
| crm_companies | approval_revision, updated_at, customer_check/contact_check/marketing_check | tarkistukset unknown/clear/blocked, oletus unknown; vain management.write + sales-oikeudet voivat muuttaa tarkistuksia; revision nousee olennaisesta tutkimus-/tilamuutoksesta |
| prospect_reviews | company_revision | palvelin/DB sitoo päätöksen tarkkaan yritysrevisioon; vanhat päätökset eivät muutu hyväksytyiksi automaattisesti |
| sales_stage_transitions | org, from_stage_id, to_stage_id | vain operaattorin hyväksymä konfiguraatio, tenant-FK:t, ei seedattuja myyntivaiheita tai siirtymiä |
| company_events | UUID, org, company, actor, resource, record_id, operation, old/new metadata, occurred_at | append-only API:lle; vaihe-/tila-/omistajuushistoria; ei kontaktien tai lähteiden sisältöä lokiin |
| gh_crm_ready | yhteinen caller-/RLS-sidottu kelpoisuusfunktio | nykyiset viisi vahvistettua kriteeriä, viimeisin OK-päätös, sama yritysrevisio, kaikki kolme clear, ei estoa, aktiivinen omistaja |
| crm_contactable_companies | security-invoker-näkymä yritysmasteriin | ainoastaan tämänhetkisesti hyväksytyt ja esteettömät jonoyritykset |
| crm_noncontactable_companies | security-invoker-näkymä samaan yritysmasteriin | ei-ESTO, mutta nykyinen kelpoisuus ei täyty; aktiivinen ja tutkimusjono eivät käytä ristiriitaisia ehtoja |
| crm_active_opportunities | security-invoker-näkymä olemassa oleviin mahdollisuuksiin | open/aktiivinen vaihe, sama aktiivinen omistaja kuin yrityksellä, ei-tyhjä seuraava toimenpide, kelpoisuus voimassa |

Olemassa olevat resurssit (PR #14): prospects, prospect_research, prospect_verifications, prospect_reviews, suppression_list, sales_pipeline_stages, sales_opportunities, sales_tasks sekä crm_contact_history. Niitä ei luoda uudelleen. Sarakkeiden täydet tyypit ja FK:t ovat kuuden migraation ketjussa ja **testitietokannan katalogista generoidussa** `src/types/database.generated.ts`-tiedostossa. `database.production.generated.ts`-live-snapshotia ei päivitetä testityypeillä; siinä on vain koko repon laatutarkistuksen vaatima automaattinen Biome-muotoilu. Tavulleen sama formatterituloste alkuperäisestä snapshotista varmistettiin erikseen.

## Kelpoisuus ja hyväksyntä

- Olemassa olevan ICP:n viisi kriteeriä ja 20 pisteen painotukset säilytetään; tämä työ ei keksi uutta pisteytystä. Niiden liiketoiminnallinen hyväksyntä on erillinen päätös ennen käyttöönottoa.
- Pelkkä ICP 100, CRM-status OK, myyjän ruksi tai selaimen POST **ei aktivoi** jonoon. Viisi viimeisintä varmennusta on vahvistettava lähteillä ja valtuutetun arvioijan annettava niiden jälkeen OK-päätös kyseiseen yritysrevisioon.
- Asiakkuus-, kontaktointi- ja markkinointitarkistuksen unknown/blocked sulkee kelpoisuuden. clear on dokumentoitu manuaalisen tarkistuksen tulos, ei automaattinen suostumus-/asiakkuuspalvelun tarkistus tai oikeus lähettää viestejä.
- Yrityksen olennaisten tietojen muuttaminen, uusi varmennus (myös confirmed), uusi HOLD-/ESTO-päätös, omistajan vapautus/peruminen tai estolähde poistaa tietueen aktiivisista projektioista heti seuraavassa luennassa. Vanhoja tapahtumia ei poisteta.
- Suppression_list ja intake-estot tarkistetaan uudelleen. Tavallinen CRM-käyttö ei voi poistaa durable-markkinointikieltoa. Myös aiempi `crm_contact_history`-contact/followup-kirjoitus tarkistaa uuden hyväksyntäehdon: vanhaa reittiä ei voi käyttää ohitukseen.
- Mahdollisuuden lisäys/päivitys varmentaa toiminnon hetkellä kelpoisuuden, seuraavan toimenpiteen ja aktiivisen vastuuhenkilön. Vastuuhenkilö on olemassa olevan RLS-mallin mukaisesti oma käyttäjä; mielivaltaista siirtoa toiselle ei lisätä.
- Vaiheen vaihto sallitaan vain operaattorin konfiguroimalla tenant-kohtaisella suunnatulla siirtymällä. Tyhjä konfiguraatio estää siirtymän; ensimmäisiä vaiheita/siirtymiä ei keksitä. Tilasiirtymä ei luo sopimusta tai kirjaa liikevaihtoa.

Kelpoisuutta muuttavat varmennus-/arviokirjoitukset sekä mahdollisuus-/kontaktointitoiminnot ottavat saman yritysrivin FOR UPDATE -lukon. Kelpoisuusfunktio on VOLATILE, jotta operaation sisäinen lukon jälkeinen luku käyttää tuoretta tilaa. Eristetyn PGlite-ajon testit eivät todista kaikkia kahden erillisen palvelinprosessin kilpailutilanteita: tämä kuuluu aidon PostgreSQL/Supabase-hyväksyntään.

## RBAC, RLS ja auditointi

Olemassa olevat `sales.read/create/update` ja `management.write` säilyvät ilman uusia rooligranteja. Hyväksyntä ja clear-tarkistukset tarvitsevat management.write:n ja organisaation myyntidatan luku-/kirjoitusoikeudet. Tekninen ylläpitäjä ei automaattisesti saa myynti-, HR- tai talousdataa. Jokainen Next POST varmentaa SSR-identiteetin, aktiivisen organisaation, Originin ja vaaditun oikeuden; jokainen tietokantakirjoitus on silti RLS-/granti-/triggerirajojen alla.

`company_events`-kirjoittaja on yksi kapea SECURITY DEFINER -triggerifunktio tyhjällä search_pathilla. Se voi lisätä vain kiinteään auditointitauluun; se ei käytä dynaamisia asiakasparametreja SQL:ssä, eikä sille ole API-execute-oikeutta. API:lla ei ole event insert/update/delete -oikeuksia. Luettava tapahtuma on tenant-/sales.read-rajattu. Lokissa säilytetään toiminnon tekijä ja vaihe/tila/omistajuus/revisio, ei kontaktien puhelinnumeroita, sähköposteja tai tutkimusmuistion tekstiä. Tapahtumien säilytys- ja poistokäytännöt vaativat erillisen tietosuojapäätöksen.

## Sovelluskytkentä

Nykyiset `/workspace/crm/*`-Next-reitit käyttävät Supabase SSR -asiakasta ja oikeita tauluja, eivät localStoragea tai sovellukseen upotettua demorekisteriä. Yritysrekisterissä on nimi/Y-tunnushaku, tilasuodatin, rajattu sivutus, yhteyshenkilöt ja yrityskortti. Aktiivinen jono lukee uuden DB-kelpoisuusnäkymän. Yrityskortin kontaktointikelpoisuus varmennetaan RPC:llä, ei lasketa selaimessa.

`/workspace/crm/revenue` täydentää olemassa olevaa lähde-/varmennus-/hyväksyntäpolkua tarkistuslomakkeella, tehtävillä, omien mahdollisuuksien vaihe-/seuraava toimenpide -päivityksellä ja yritystapahtumilla. Valittu prospekti ja yritys haetaan tarkalla tenant-/UUID-ehdolla, eivät vain ensimmäisestä listaikkunasta. Suuret listat ja historiat ovat näkyvästi rajattuja; täysi cursor-pohjainen tutkimushistorian navigointi ei ole tämän työn valmis ominaisuus.

Oikea ympäristökytkentä on **BLOCKED**, kunnes uuden skeeman hyväksytty testiympäristö ja Auth/PostgREST-asetukset on annettu hallitusti. Käyttäjän kielto tuotantomigraatioille ja -julkaisulle säilyy. Emme kytke näitä reittejä vanhaan tuotantoskeemaan väittämällä uusien taulujen jo olevan olemassa.

## Testaus ja käyttöönottoportit

- Vanhan 726 SQL-tarkistuksen sarja ajetaan historiallista viiden migraation sopimusta vasten ennen lisämigraatiota; uusi kriittinen sarja sen jälkeen. Vanhaa testiä ei poisteta uuden rajan takia.
- Uusi SQL-sarja koettelee hyväksynnän ohitusta, checksum-/duplikaattirajaa, tyhjää seuraavaa toimenpidettä, vanhentunutta revisiota, uusia varmennuksia, markkinointikieltoa, omistajan vapautusta, organisaatioita, teknistä/anon-roolia sekä auditin muutos-/poisto-/väärennysyrityksiä.
- Yksikkötestit: Y-tunnus, CSV, epäkelpo seuraava toimenpide, tarkistustilat ja lähde-URL:t.
- SDK-integraatio käyttää oikeaa Supabase SDK:ta ja eristettyä PGlite PostgreSQL-moottoria paikallisen rajatun REST-adapterin kautta. Se testaa oikean SQL:n/RLS:n persistenceä, ei GoTrue/PostgRESTin toteutusta. Adapteri on vain tests-koodissa; sovellus ei voi aktivoida sitä ympäristöflagilla.
- Playwright ajaa oikean Next production-buildin samoihin testitauluihin ja harjoittaa pysyvän yrityksen luomisen, tutkimuksen, viisi varmennusta, tarkistukset, hyväksynnän, mahdollisuuden ja tehtävän. Negatiiviset suorien DB/API-kirjoitusten testit ovat erikseen.

**NO-GO tuotantoon**, kunnes kuuden version clean replay ja upgrade, native PostgreSQL 17 -kilpailutilanteet, oikea Supabase Auth/PostgREST/RLS, liiketoiminnan pisteytys/vaihekonfiguraatio, tietosuoja, palautuskoe ja erillinen julkaisu-/migraatiolupa on hyväksytty.

Palautus: älä poista historiallisia tauluja tai migraatioledgeria. Keskeytä uuden UI-version käyttö / palauta edellinen sovellusversio; huomioi, että DB:n uusi kelpoisuusraja jää tarkoituksellisesti fail-closed-tilaan. Tietokantapalautus vain hyväksytystä varmuuskopiosta testatun operaattorimenettelyn mukaan; ei automaattista destructive down -migraatiota. Ennen ajoa ota backup, testaa palautus, tarkista ledger, vanhat OK-rivit ja avoimet mahdollisuudet; uusi kelpoisuus sulkee kaikki ilman ajantasaista päätöstä, ei myönnä uusia oikeuksia.


## Toteutunut paikallinen testinäyttö

- `npm run db:test`: **757/757 SQL-tarkistusta**, kuusi migraatiota vain kertakäyttöiseen PGlite/PostgreSQL 19.0 -muistitietokantaan. 726 vanhaa tarkistusta + 31 uutta kriittistä hyväksyntätarkistusta. Ei native PostgreSQL 17 -väitettä.
- `npm run test:company`: **4/4 testitapausta**, joista yksi ajaa oikean SDK:n CRUD-/RLS-/duplikaatti-/hyväksyntä-/opt-out-polut oikeaan SQL-moottoriin paikallisen adapterin kautta. Muut testaavat ID/CSV/validointirajat.
- `npm run test:auth`: **27/27** olemassa olevaa integraatioregressiota.
- `npm run test:e2e:company`: **1/1 pitkä Playwright-työnkulku PASS**. Kirjautuminen, organisaatiovalinta, yrityksen luonti ja reload-persistence, tutkimus, viisi varmennusta, kolme tarkistusta, valtuutettu hyväksyntä, mahdollisuus vastuulla/seuraavalla toimella, tehtävän luonti ja tilapäivitys, CSRF-esto, aktiivisen/tutkimusjonon ero, markkinointikiellon aiheuttama poistuminen ja API:n uudelleenhyväksynnän esto.
- Työnkulun axe mobiilissa 320×568 ja työpöydällä 1280×800: **0 rikkomusta**, ei dokumentin vaakaylivuotoa; kaksi kuvakaappausta. Ei kaikkien selainten tai täydellisen WCAG-vaatimuksen hyväksyntää.
- Tyyppien generointi ja `db:types:check` läpäisivät kuuden version katalogia vasten. Migraatiomanifestin kaksi tamper-/yllätysmigraatiotestiä läpäisivät.
- Build ja tsc läpäisivät production-buildin yhteydessä. Koko repon lint/check läpäisee turvallisten muotoilu-/importtikorjausten jälkeen; jäljellä **72 ei-estävää varoitusta**. Työn ulkopuolisiin sivuihin tehdyt muutokset ovat Biomen muotoilua/importtien järjestystä, eivät uusia toimintoja. `biome.json` ja workflow-tiedostot muuttumattomat. Pakettien versiot/lockfile muuttumattomat; package.json lisää vain kaksi testikomentoa.
- Riippuvuusauditointi: **0 ilmoitettua haavoittuvuutta**. Ei väitettä tuntemattomien haavoittuvuuksien puuttumisesta.

Testi paljasti ja korjattiin: testiadapterin numerollisten sarakenimien validointi, dynaamisten tarkistusvalitsimien täsmällinen label-sidos sekä aktiivisen ja odottavan jonon ristiriitainen vanha ICP/status-ehto. Tilalle ei lisätty testiohitusta: jonot käyttävät nyt vastakkaisia saman kelpoisuusfunktion DB-projektioita. Adapteri ei ole tuotannossa eikä sitä importoida src-koodiin.

## Jäljellä olevat hyväksyntäpäätökset / NO-GO

1. Aito hyväksytty Supabase-testiympäristö ja oikean Auth/PostgRESTin pyyntö-/revokaatio-/kilpailutilannevarmennus; tähän ei ole tässä työssä hallittua yhteyttä. Tuotantokytkentä ja uusi DDL eivät kuulu annettuun lupaan.
2. Perityn ICP:n toimiala/alue/henkilömäärä/projektikoko/päättäjäpainotuksen nimenomainen liiketoimintahyväksyntä. Nykyinen painotus ei ole tässä keksitty uusi yleispätevä malli.
3. Organisaation hyväksytty vaihe- ja siirtymäkatalogi. Tyhjä katalogi ei muodosta toimivaa tuotannon myyntiputkea; vain testissä on synteettinen vaihe ja siirtymä.
4. Auditointisäilytys, henkilötietojen käsittelyperusteet, oikea varmistus-/palautuskoe ja kapasiteetti-/indeksisuunnitelman mittaus edustavalla synteettisellä kuormalla. Uudet audit-/tarkistusrakenteet eivät vapauta GDPR-velvoitteista.
5. Suuren rekisterin täysi cursor-navigointi tutkimus-/auditointihistoriaan, native Safari/iOS ja manuaalinen ruudunlukija. Käyttöliittymä on nyt rajattu ja ilmoittaa rajat, ei väitä kaikkia rivejä näkyviksi.

**GO:** rajatun toteutuksen ja migraation katselmointi. **NO-GO:** tuotantokäyttö, tuotantokytkentä ja tuotantomigraatio. Seuraava P0 on kuuden version upgrade- ja hyväksymistesti oikeassa eristetyssä Supabase-ympäristössä ennen tuotantoskeeman laajentamista. Uusi koodi ei ole vielä tuotannossa eikä tehtävän live-kytkentäkohtaa merkitä valmiiksi.

## Muutetut tiedostot

- `docs/database/COMPANY_MASTER_AND_CRM_V1.md`
- `docs/database/COMPANY_MASTER_AND_CRM_V1.mmd`
- `package.json`
- `playwright.company.config.ts`
- `scripts/company-e2e.ts`
- `scripts/database-foundation.mjs`
- `src/app/auth/activate/page.tsx`
- `src/app/auth/layout.tsx`
- `src/app/auth/login/page.tsx`
- `src/app/auth/password-field.tsx`
- `src/app/auth/reset-password/page.tsx`
- `src/app/portal/[section]/page.tsx`
- `src/app/portal/layout.tsx`
- `src/app/portal/page.tsx`
- `src/app/workspace/academy/[section]/page.tsx`
- `src/app/workspace/accounts/[section]/page.tsx`
- `src/app/workspace/admin/[section]/page.tsx`
- `src/app/workspace/assets/[section]/page.tsx`
- `src/app/workspace/assets/[section]/upload.tsx`
- `src/app/workspace/commercial/[section]/page.tsx`
- `src/app/workspace/commercial/[section]/wizard.tsx`
- `src/app/workspace/crm/[section]/page.tsx`
- `src/app/workspace/crm/_components/crm-views.tsx`
- `src/app/workspace/crm/revenue/page.tsx`
- `src/app/workspace/crm/revenue/save/route.ts`
- `src/app/workspace/dashboard/[id]/page.tsx`
- `src/app/workspace/finance/[section]/page.tsx`
- `src/app/workspace/hr/[section]/calendar.tsx`
- `src/app/workspace/hr/[section]/page.tsx`
- `src/app/workspace/layout.tsx`
- `src/app/workspace/organization/[section]/page.tsx`
- `src/app/workspace/organization/member/[id]/page.tsx`
- `src/app/workspace/page.tsx`
- `src/app/workspace/production/[section]/calendar.tsx`
- `src/app/workspace/production/[section]/page.tsx`
- `src/app/workspace/projects/[section]/page.tsx`
- `src/app/workspace/reports/[section]/page.tsx`
- `src/components/entity/data-table.tsx`
- `src/components/entity/entity-detail.tsx`
- `src/components/entity/entity-drawer.tsx`
- `src/components/entity/entity-form.tsx`
- `src/components/ghoulhouse/command-menu.tsx`
- `src/components/ghoulhouse/index.ts`
- `src/components/ghoulhouse/patterns.css`
- `src/components/ghoulhouse/tokens.css`
- `src/components/portal/portal-shell.tsx`
- `src/components/portal/portal-view.tsx`
- `src/lib/accounts/registry.ts`
- `src/lib/assets/registry.ts`
- `src/lib/commercial/registry.ts`
- `src/lib/crm/production.ts`
- `src/lib/crm/workflow.ts`
- `src/lib/dashboard/access.server.ts`
- `src/lib/dashboard/registry.ts`
- `src/lib/finance/registry.ts`
- `src/lib/hr/registry.ts`
- `src/lib/portal/registry.ts`
- `src/lib/production/registry.ts`
- `src/lib/projects/registry.ts`
- `src/lib/reporting/registry.ts`
- `src/lib/sales/registry.ts`
- `src/proxy.ts`
- `src/types/database.generated.ts`
- `src/types/database.production.generated.ts`
- `supabase/migration-manifest.json`
- `supabase/migrations/20261226083000_company_master_crm_v1.sql`
- `supabase/tests/revenue/company-master-test.sql`
- `tests/auth/fixture.ts`
- `tests/auth/frontend-final.spec.ts`
- `tests/company/company.test.ts`
- `tests/company/database.ts`
- `tests/company/workflow.spec.ts`
