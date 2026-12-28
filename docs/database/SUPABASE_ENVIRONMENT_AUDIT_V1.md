# GH_OS_SUPABASE_ENVIRONMENT_VERIFICATION_V1 – ympäristöauditointi

Auditointipäivä 26.12.2026 UTC. Kohde: `Jambovisuaalit/ghoulhouse-os-v1`, Vercel-projekti `ghoulhouse-os-v1`. Katselmoitu [PR #2](https://github.com/Jambovisuaalit/ghoulhouse-os-v1/pull/2), head `ff5b9f10d296d68555029b864e7e220054ab7fb9`, base `feat/rbac-rls-foundation-v1` (`86196eb1f858e98f42e8cd5970cc5a7393e96fcf`). Etä-main on edelleen `e6b33d97bff7659ea63179b5e31bd8fe43f91276`. PR #2 on avoin draft, ei yhdistetty.

## Päätös ja luokitus

**NO-GO tuotantokytkentään ja kaikkiin ulkoisiin migraatioajoihin. GO vain dokumenttien ja paikallisen ehdokasskeeman katselmointiin.** Live-Supabasen tunnistus ja tarkastus ovat estyneet; tämä raportti ei korvaa niitä.

Jokainen luokitus koskee vain nimettyä väitettä:

- **PASS:** rajattu tarkastus on tehty ja näyttö tukee väitettä.
- **FAIL:** toistettu virhe tai määritelty hyväksymisvaatimus ei täyty.
- **BLOCKED:** tarkastukseen ei ole tarvittavaa hallittua pääsyä/näyttöä. Ei tarkoita, että kohde olisi tyhjä tai viallinen.
- **DECISION_REQUIRED:** omistajan/tietosuojan/liiketoiminnan päätös puuttuu. Ei oletusarvoa eikä hiljaista hyväksyntää.

## Kaikkien pyydettyjen kohtien tila

| ID | Tarkastuskohde | Tila | Havainto / jatko |
|---|---|---|---|
| ENV-01 | Käytettävissä olevien Supabase-projektien täydellinen luettelo | BLOCKED | Vercelin resurssilista ei ole Supabasen organisaation projektiluettelo; Supabase-hallintalukua ei ole käytettävissä |
| ENV-02 | GhoulHouse OS:lle tarkoitettu projekti | DECISION_REQUIRED | Käyttäjä on antanut projektiviitteen sisältävän URL:n; sitä käsitellään ehdokkaana, ei vahvistettuna testi-/tuotantokohteena |
| ENV-03 | Ehdokkaan project ref varmennettu hallintatiedosta | BLOCKED | Hostnamesta luettava viite on vain käyttäjän toimittama tunniste, ei riippumaton varmennus; arvoa ei toisteta julkisessa repossa |
| ENV-04 | Supabase-organisaatio, projektin nimi, omistaja | BLOCKED | Ei hallittua projektimetadatan näyttöä |
| ENV-05 | Development / staging / production -roolitus | DECISION_REQUIRED | Omistajan on hyväksyttävä erillinen ympäristökartta ennen kytkentää |
| ENV-06 | Supabasen tarkka AWS-alue ja PostgreSQL-versio | BLOCKED | URL, viive tai Vercelin alue eivät todista niitä |
| ENV-07 | Live-taulut, kaikki sovellusskeemat, RLS, funktiot, triggerit, indeksit, grants ja migraatioledger | BLOCKED | Ei live-SQL- tai Management API -lukua; [drift-raportti](SCHEMA_DRIFT_REPORT_V1.md) sisältää vain todennetun paikallisen vertailupohjan |
| ENV-08 | GH_OS_DATABASE_FOUNDATION_V1 / RBAC -ehdokas rekonstruoitu ja testattu | PASS | 2 migraatiota, 8 taulua, 133 SQL-väitettä PGlite-muistitietokannassa; ei live-väite |
| ENV-09 | GDPR, henkilötiedot, DPA ja siirrot hyväksytty | BLOCKED | Sopimus-/käsittelynäyttö puuttuu; päätöspyyntöjä [tietosuojaraportissa](DATA_PROTECTION_ASSESSMENT_V1.md) |
| ENV-10 | Nykyinen Supabase-plan, lasku, kuukausikulu, quota, backupit | BLOCKED | Julkinen hinnasto ei ole tilikohtainen laskutus- tai backup-näyttö; [kustannusraportti](COST_BASELINE_V1.md) |
| ENV-11 | Vercelin projektikohtaiset envit ja resurssikytkennät tarkastettu | PASS | Projektin env-lista tyhjä; Supabase-Marketplace-asennuksia 0, projektille liitettyjä Supabase-resursseja 0, storage-kytkentöjä 0 |
| ENV-12 | Kaikki mahdolliset team-shared-env-kytkennät varmennettu | BLOCKED | Erillinen shared-env-listaus palautti HTTP 403; projektin tyhjä lista ei ole tämän laajemman tarkastuksen korvike |
| ENV-13 | Vercel Authentication käytössä kaikille julkaisuille | PASS | Luettu `ssoProtection.deploymentType = all`; asetusta ei muutettu. Mahdollisia bypass-linkkejä ei auditoitu |
| ENV-14 | PR #2:n neljä check-virhettä selvitetty | PASS | Neljä diagnostiikkaa kolmessa muuttumattomassa RLS-tiedostossa; juurisyy ja minimikorjaus kuvattu drift-raportissa |
| ENV-15 | PR #2:n koko `npm run check` läpäisee | FAIL | Exit 1; samat 4 virhettä + 1 erillinen varoitus. Virheitä ei korjattu tämän katselmointipyynnön yhteydessä |
| ENV-16 | Ympäristökohtainen migraatio-/palautussuunnitelma laadittu | PASS | [Readiness-suunnitelma](MIGRATION_READINESS_V1.md); suunnitelman olemassaolo ei hyväksy ajoa |
| ENV-17 | Migraatiot ja palautus todennettu oikealla eristetyllä Supabasella | BLOCKED | Paikallinen PostgreSQL WASM ei varmista GoTrue/PostgREST/tuotantoversion yhteensopivuutta |

## Näyttörekisteri

Kaikki seuraavat luvut on tehty tätä auditointia varten 26.12.2026 UTC, ennen dokumenttien julkaisua. Raakoja vastauksia ei commitoida: ne voivat sisältää ympäristöarvoja tai eri projektien metadataa.

| Näyttö | Menetelmä | Turvallinen tulos |
|---|---|---|
| E1 | GitHub `get_pull_request`, `list_check_runs`, `list_commit_statuses` PR #2:n headille | 1 commit, 10 muuttunutta tiedostoa; vain Vercel Preview Comments -check ja Vercel-status success, ei DB-laatuajon näyttöä |
| E2 | `vercel integration installations --integration supabase` ja `integration list ghoulhouse-os-v1 --integration supabase`, session tiimirajaus | Tyhjät asennus-/resurssilistat |
| E3 | Connector-haku Supabaseen session tiimissä | Löytynyt yhteys oli liitetty muuhun projektiin; sitä ei käytetty, attachattu eikä sen tokenia luettu. Ei projektien täydellistä Supabase-inventaariota |
| E4 | `vercel env ls --project ghoulhouse-os-v1`, `storage status --project ghoulhouse-os-v1` | Ei projektienv-rivejä; stores-lista tyhjä. Ei `env pull` -komentoa tai avainarvojen lukua |
| E5 | Projektin API GET, välitön turvallisten kenttien poiminta | Repo-kytkentä oikeaan repositorioon, productionBranch main, Node 26.x, functionDefaultRegions [iad1], Authentication all, projektin env-metadata [] |
| E6 | `vercel environments list --project ghoulhouse-os-v1` | production, preview, development; ei listattuja custom-ympäristöjä |
| E7 | Erillinen team-shared-env GET | 403 “You don't have permission to list the shared environment variable.” Ei puuttumisväitettä tai oikeuksien kiertoa |
| E8 | PR #2:n täsmällisen julkaisun `vercel inspect` | READY, target preview. Ei tietokantakytkennän tai migraation todiste |
| E9 | Repon koodin/riippuvuuksien ja RLS-haaran vertailu | PR #2:ssa ei Supabase-asiakasriippuvuutta tai runtime-DB-kutsuja. requirePermission on apufunktio, ei kytketty dataoperaatioon. SSR-työ ei sisälly tähän headiin |
| E10 | Puhdas npm ci ja paikalliset tarkistukset, Node 26.15.1 | Tarkat tulokset [drift-raportissa](SCHEMA_DRIFT_REPORT_V1.md); kaikki lähdekoodi/migraatiot pidetty muuttumattomina |
| E11 | PGlite-katalogien luku fixture + 2 migraatiota | Ehdokasskeeman 8 taulua, 9 RLS-policyä, 5 funktiota public/gh_private-skeemoissa, 9 user-triggeriä, 10 indeksiä; **ei live-inventaariota** |

## Vercel → Supabase -ympäristökartta

| Vercel-ympäristö | Projektikohtainen muuttuja-/resurssinäyttö | Supabase-kohde | Tila |
|---|---|---|---|
| development | Ei listattuja projektimuuttujia tai resurssikytkentää | Ei varmennettua kohdetta | BLOCKED |
| preview | Ei listattuja projektimuuttujia tai resurssikytkentää; PR #2:n preview READY | Ei varmennettua kohdetta; frontend-build ei aja SQL:ää | BLOCKED |
| production | Ei listattuja projektimuuttujia tai resurssikytkentää; Git production branch main | Ei varmennettua kohdetta | BLOCKED |
| custom | Ei custom-ympäristöjä listauksessa | Ei kartoitettavaa listattua custom-kohdetta | PASS |
| team-shared / ulkoisen CI:n tai kehittäjän paikallinen konfiguraatio | Shared-luku estyi; ulkopuolista CI-/paikallisenv-karttaa ei saatu | Ei täydellistä poissulkevaa näyttöä | BLOCKED |

Kartassa BLOCKED ei tarkoita, että projektienv-kysely epäonnistui: se tarkoittaa, ettei oikeaa kohdeprojektia ja kaikkia mahdollisia konfiguraatiolähteitä voitu varmentaa. Ei salaisten arvojen, osittaisten avainten, JWT:n tai tietokantayhteysmerkkijonojen julkaisua. Käyttäjän aiemmin lähettämää publishable-arvoa ei käytetty hallintatunnuksena tai commitoitu.

## Seuraava pienin avaus

**DECISION_REQUIRED:** omistaja vahvistaa suojatussa, salaisuuksia sisältämättömässä aineistossa ehdokasprojektin käyttötarkoituksen ja organisaation. **BLOCKED:** sen jälkeen tarvitaan projektikohtainen hallittu read-only -polku tai omistajan metadatatoimitus: aluekoodi, PostgreSQL-versio, redaktoitu skeema/ledger, laskutus-/quota- ja backup-yhteenveto. Avaimia, access tokenia, DB-salasanaa tai asiakasrivejä ei toimiteta chattiin tai julkiseen PR:ään. Lisä-Vercel-kirjoitusoikeus ei korvaa puuttuvaa Supabase-hallintayhteyttä.

## Turvarajaus

**PASS:** vain lukuja ja paikallisia testejä. Ei maksullisia resursseja, tuotantomigraatioita, ulkoisia SQL-ajoja, env-muutoksia, tietojen vientiä tai oikeuksien heikennyksiä. Tämän muutoksen sisältö on vain viisi auditointidokumenttia. Olemassa olevaa julkista repo-tilaa ei muutettu yksityiseksi eikä katselmointi hyväksy sen sopivuutta henkilötiedon säilyttämiseen.

## Lähteet

- [PR #2](https://github.com/Jambovisuaalit/ghoulhouse-os-v1/pull/2), sen yllä yksilöity head, migraatiot, workflow ja toistetut paikalliset tarkistukset.
- [Vercel Authenticationin API-arvo `all`](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication).
- [Vercel-funktioiden alueet: iad1 = Washington, D.C.](https://vercel.com/docs/functions/configuring-functions/region).
- Supabasen julkiset ensisijaiset lähteet on linkitetty tietosuoja- ja kustannusraporteissa. Ne eivät todista tämän tilin toteutunutta konfiguraatiota.
