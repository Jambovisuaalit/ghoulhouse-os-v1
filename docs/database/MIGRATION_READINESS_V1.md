# MIGRATION_READINESS_V1

26.12.2026 UTC. **GH_OS_SUPABASE_ENVIRONMENT_VERIFICATION_V1**. Tämä on toteutettavaan työhön valmistava, ympäristökohtainen suunnitelma, ei ajo- tai tuotantolupa. Tässä työssä ei luotu resursseja tai muutettu live-Supabasea/Vercelin konfiguraatiota.

## 1. Perusteltu GO/NO-GO

**GO:** tämän viiden dokumentin katselmointi sekä PR #2:n olemassa olevan ehdokasskeeman paikalliset testit. Näyttö: 133 SQL-väitettä, tyyppien drift-check, 12 palvelinvaltuutustestiä, lint/typecheck/audit/build läpäisevät rajatussa paikallisympäristössä.

**NO-GO:** tuotantotietokannan kytkentä, kaikki ulkoiset migraatiot, tuotantodatan käyttö, palautusajo ja PR #2:n julistaminen käyttöönotettavaksi.

Perusteet:

1. **BLOCKED:** tarkoitettu Supabase-projekti, organisaatio, alue, PostgreSQL-versio ja live-migraatiohistoria eivät ole varmennettuja.
2. **BLOCKED:** todellista schema driftiä, grants/exposed-schema/Auth-kokonaissuojausta ja palautuskykyä ei ole testattu.
3. **FAIL:** PR #2:n täysi check sisältää neljä aiempaa virhettä. Hosted DB-laatuportti ei kata sen lisämigraatiota.
4. **BLOCKED / DECISION_REQUIRED:** tilikohtaiset kustannukset, budget, DPA/tietosuojan hyväksyntä, käsittelyalueet, retention ja RPO/RTO puuttuvat.
5. **BLOCKED:** aito Supabase Auth/PostgREST/SSR-ketju ja oikean version eristetty yhteensopivuustesti puuttuvat. READY-preview ei aja tietokantamigraatioita eikä todenna integraatiota.

## 2. Tämän suunnitelman muuttumaton julkaisuyksikkö

**PASS – ehdokkaan yksilöinti:** [PR #2](https://github.com/Jambovisuaalit/ghoulhouse-os-v1/pull/2), `ff5b9f10d296d68555029b864e7e220054ab7fb9`, kohdehaara `feat/rbac-rls-foundation-v1`. PR #1 on sen pohjalla oleva erillinen RLS-työ; kumpaakaan ei yhdistetty tässä auditoinnissa. Etä-main `e6b33d97bff7659ea63179b5e31bd8fe43f91276` ei sisällä tätä koko ehdokasta.

Migraatiojärjestys ja täsmälliset tiivisteet ovat [drift-raportissa](SCHEMA_DRIFT_REPORT_V1.md):

1. `20261225225813_gh_os_rbac_rls_foundation_v1.sql`.
2. `20261226004501_gh_os_database_foundation_v1.sql`.

**PASS – ei lähdekoodikorjauksia:** auditointitoimitus lisää vain viisi dokumenttia. Se ei korjaa CK-01…04:ää, muuta generaattoria, SQL:ää tai workflowta. Readiness on tarkistettava uudelleen jokaisen koodi-/migraatiomuutoksen jälkeen. Julkaisematta jäänyt aiempi CI- tai SSR-työ ei ole hyväksytyn julkaisuyksikön osa.

## 3. Ympäristökartta ja pysäytysportit

| Ympäristö | Varmennettu tämän työn aikana | Ehdotettu kohde / toiminta | Nykytila |
|---|---|---|---|
| Paikallinen | PGlite 0.6.4 / PostgreSQL 19.0, synteettinen auth-fixtuuri, 2 migraatiota | Testit saa toistaa vain eristetyssä muistissa | PASS tässä rajassa |
| Vercel development | Ei projektienv- tai resurssikytkentää listauksessa | Vain omistajan hyväksymä ei-tuotanto-Supabase myöhemmin; paikalliset envit säilytetään ignoroituina | BLOCKED |
| Vercel preview | PR #2:n frontend READY, ei projektienv-kytkentää listauksessa | Erillinen oikean version Supabase-testiympäristö, synteettinen data ja rajatut callbackit | BLOCKED |
| Staging | Ei listattua custom Vercel -ympäristöä tai varmennettua Supabase-kohdetta | Päätetään onko erillinen staging tarpeen; ei maksullisen ympäristön automaattista luontia | DECISION_REQUIRED |
| Vercel production | Production branch main; Authentication all; env-lista tyhjä | Ei kytkentää ennen kaikkien release-porttien hyväksyntää | BLOCKED |
| Team-shared / ulkoinen CI | Shared-env-listaus 403; ulkoisen CI:n konfiguraatio ei kokonaisuudessaan tiedossa | Vain targetiin liittyvien kytkentöjen redaktoitu metadata, ei arvojen jakoa | BLOCKED |

Taulukko ei oleta samaa Supabase-projektia previewlle ja productionille. Tuntematonta käyttäjän URL:ää käsitellään mahdollisena tuotantona ja pidetään koskemattomana. Uusia maksullisia projekteja, branch-resursseja, replica-instansseja tai backup-lisäosia ei luoda tämän suunnitelman nojalla.

## 4. Vaihe A – luku, identiteetti ja lähtötilan lukitseminen

**BLOCKED kunnes kohdekohtainen hallittu read-only-polku tai omistajan salaisuuksista puhdistettu näyttö on saatavilla.**

1. Kirjaa kohteen project ref, organisaatiotunniste, nimi, roolitus (testi/staging/tuotanto), exact region, PostgreSQL-versio ja UTC-lukuaika. Kaksi ihmisen tarkistamaa identiteettilähdettä (esim. hallintatieto + hyväksytty resurssikartta); älä valitse kohdetta pelkän hostname-arvauksen tai repo-haaran perusteella.
2. Vahvista käyttöoikeus ja operaation read-only-luonne. Ei service-role-/DB-salasanan/access tokenin lähettämistä keskusteluun. Nykyistä väärään projektiin liitettyä connectoria ei uudelleenkäytetä oletuksella eikä pääsyä laajenneta ilman hyväksyntää.
3. Lue täydellinen objekti-/RLS/grants/ledger-inventaario [drift-raportin menettelyllä](SCHEMA_DRIFT_REPORT_V1.md#7-live-driftin-sulkemismenettely). Olemassa oleva inventory.sql on vain osainventaario; sitä täydennetään hyväksytyssä lukuyhteydessä, ei tuotantodataexportilla.
4. Vertaa actual vs. exact expected. Jos taulu/migraatioversio on osittainen, samanniminen mutta erilainen tai live-historiaa on jo muutettu, **STOP**. Suunnittele katselmoitu uusi forward-migraatio. Älä aja CREATE uudelleen, poista olemassa olevia objekteja tai käytä migration repairia ristiriidan ohittamiseen.
5. Todenna tilikohtainen hinta/backup-/palautusnäyttö ja tietosuojan hyväksyntä. Tämän vaiheen tulos ei vielä anna write-lupaa.

**DECISION_REQUIRED:** käytetäänkö developmentissa ja previewssa erillisiä nykyisiä projekteja tai muuta maksutonta eristettyä ratkaisua. Omistaja päättää myös alueen, käyttöbudjetin ja säilytys-/poistomallin. Vercelin iad1-laskennan sopivuus ratkaistaan ennen henkilötietoa.

## 5. Vaihe B – eristetty oikean Supabase-pinon hyväksymistesti

**BLOCKED:** kohde ja sen mahdollinen provisiointi tarvitsevat erillisen hyväksynnän. Suunniteltu testijärjestys:

1. Kiinnitä testissä sama PostgreSQL-pääversio ja tarvittavat extensionit kuin varmennetussa kohteessa. Käytä erillistä ei-tuotantoa ja vain synteettisiä identiteettejä/organisaatioita.
2. Ota talteen puhdas baseline, migraatiotiedostojen hashit ja testikohteen identiteetti. Käytä standardia Supabase-migraatiotyökalua ledgerin kanssa; älä korvaa sitä PGliten suoralla `exec`-ajolla.
3. Sovella baseline-tilan mukaan vain puuttuvat, katselmoidut versiot 1 → 2. Molemmat SQL:t sisältävät transaction-rajat; ledgerin kirjaus ja työkalun virhetilakäyttäytyminen on testattava samalla versiolla. Ei osittaisen ajon hiljaista hyväksyntää.
4. Aja kaikki 133 SQL-väitettä vastaavista testitiedostoista erillisessä disposable-testitietokannassa. RLS-fixtuurin roolien/auth-skeeman CREATEt ovat plain PostgreSQL -testiä varten, eivät sellaisenaan Supabase-projektiin ajettava bootstrap. Aidon Supabase-testin tulee käyttää sen valmiita Auth/anon/authenticated-rooleja ja oikeaa JWT/REST-polun käyttäjäkontekstia.
5. Testaa aidosti: anon/no-session, anonyymi Auth-käyttäjä, jäsen ilman roolia, keskeytetty jäsen, deaktivoitu organisaatio, moniorganisaatiojäsen, tekninen ylläpitäjä ilman HR/talousroolia. SELECT/INSERT/UPDATE/DELETE, roolikorotus, audit-log write/delete/truncate, organisaatioavaimen vaihto ja epävalidi FK/unique on estettävä tarkoitetusti.
6. Testaa allowed-polku erikseen: oma display_name-muutos onnistuu, muu profiili ei muutu, aikaleima liikkuu vain aidossa muutoksessa, created_at ei muutu, oikeuksien peruminen vaikuttaa seuraavaan DB-pyyntöön ja samannimisten roolien organisaatiot eivät sekoitu.
7. Testaa idempotentti operaattorin roolimyöntö samoilla tenant-yhdistelmäavaimilla; yksi rivi ja yksi INSERT-audit. Tämä ei hyväksy avoimia liiketoimintakomentoja tai yleistä idempotency-key-APIa.
8. Generoi tyypit oikeasta eristetystä skeemasta hyväksytyllä työkalulla, vertaa PR:n katalogipohjaiseen tyyppikuvaan, nullable/default/FK/RPC ja sovelluksen SDK-yhteensopivuus. Ei hiljaista generointia tuotantotunnuksella.
9. Aja palautusharjoitus (alla), käytä todellista RPO/RTO-ajanmittausta ja varmista audit-/revokaatiohistorian jatkuvuus. Vasta sitten QA:n allekirjoitettu näyttö.

**FAIL tällä hetkellä:** testit eivät kuulu hosted CI:n nykyiseen lisämigraatiokattavuuteen. **DECISION_REQUIRED:** hyväksy rajattu CK-01…04-muotoilukorjaus sekä erillinen workflow-korjaus, joka ajaa molemmat migraatiot ja `db:types:check` oikeasta PR-headista. Käyttöoikeuksia ei alenneta eikä Biomen sääntöjä sammuteta. Auditointi ei julkaise workflow-muutosta tämän suunnitelman nimissä.

## 6. Vaihe C – sovellus-/preview-kytkennän suunnitelma

**BLOCKED:** SSR-toteutus, kohteen hyväksyntä ja oikea testiympäristö eivät ole PR #2:ssa valmiina. Vain tietokantataulujen valmistuminen ei ole auth-julkaisun lupa.

- Tarkista previewn tarkka commit ja ympäristökartta. Käyttäjä syöttää tarvittavat env-arvot itse hyväksyttyyn ympäristömuuttujien hallintaan; niitä ei välitetä chatissa, PR:ssä tai CLI-argumentteina. Tässä ei pyydetä arvoja eikä aseteta niitä.
- Pidä previewn/testin osoitteet ja Auth callback-/redirect-allowlist erillään tuotannosta. Ei wildcard-redirectiä pääsyongelman kiertämiseksi.
- Varmista palvelinpuolen identiteetti, kutsupohjainen aktivointi, session refresh, logout, fail-closed ja operaatiokohtainen permission-RPC ennen todellisia tietokyselyjä; ei privileged fallbackia.
- Varmista, ettei missään branch-/shared-/buildtime-konfiguraatiossa osoiteta previewsta tuotantoon. Listaamatta jäänyt shared-env-kytkentä on avattava, ei ohitettava.
- Vercel Authentication säilytetään. Testaamisen esteenä olevaa oikeutta ei poisteta suojauksen purkamisella.

## 7. Vaihe D – tuotantomuutoksen erillinen lupa

**BLOCKED:** kaikki edelliset portit on suljettava ensin. Tuotannon migraation hyväksyntä ei sisälly tähän tehtävään.

Ehdotetun muutostiketin pakolliset tiedot:

- Tarkka hyväksytty Supabase-organisaatio/project ref/region/versio ja Vercel-environment-kartta.
- Release SHA, migraatiohashit ja lähtö-ledgerin redaktoitu tilannekuva; uudelleenluku juuri ennen ajoa.
- Sovellettavat versiot, vaikutusarvio olemassa oleviin riveihin/lukkoihin, mahdollinen käyttökatko ja ennalta hyväksytty `lock_timeout`/`statement_timeout`. Arvoja ei keksitä ilman staging-kuormamittausta.
- Todellinen palautuspiste/-varmistus, palautustestin näyttö, kustannus-/tietosuojahyväksyntä, RPO/RTO ja named operator/QA/release approver -roolit.
- Eri hyväksyntä migraatiolle ja sovelluksen kytkennälle; turvalliset stop-kriteerit ja yhteyshenkilö.

Ajon aikana (vain myöhemmin hyväksyttävässä työssä) operaattori varmistaa kohteen kahteen kertaan, pysäyttää sovitusti kirjoitukset tarvittaessa, käyttää vähimpiä riittäviä katselmoituja migraatio-oikeuksia, ajaa yhden release-yksikön kerrallaan ja tallentaa tuloksen. Ei production branchin automaattista promootiota, RLS:n disablea tai superuser-granttia sovellusasiakkaalle. Jos identiteetti, ledger, drift, timeout tai testitulos poikkeaa, pysäytä ja eskaloi, älä jatka seuraavaan versioon.

## 8. Palautussuunnitelma ympäristöittäin

| Tilanne / ympäristö | Suunniteltu palautustoimi | Nykyinen näyttö / tila |
|---|---|---|
| Paikallinen PGlite | Sulje/tuhoa disposable-muisti ja rakenna samasta hash-lukitusta ketjusta uudelleen; ei muiden envien vaikutusta | PASS, ajuri luo ja sulkee muistitietokannan |
| Eristetty dev/testi ilman säilytettävää dataa | Operaattori varmistaa disposable-luokituksen; hyväksytty uudelleenrakennus testikohteessa. Ei automaattista etäprojektin poistoa | BLOCKED kunnes kohde varmennettu |
| Staging palautusharjoitus | Palauta hyväksytty backup ensin erilliseen eristettyyn kohteeseen; varmista schema/data/grants/Auth/Storage ja mitattu aika | BLOCKED, ei harjoitusta |
| Tuotantomigraation SQL epäonnistuu ennen commitia | Pysähdy; varmista oikea rollback ja ledgerin tila. Älä suorita seuraavaa migraatiota tai repairia automaattisesti | BLOCKED todellisen työkaluversion testistä |
| Migraatio commitoitu, sovellus ei vielä kytketty | Säilytä pääsyrajat; valitse katselmoitu forward-fix tai erillinen palautuspäätös. Älä pudota tauluja tai uusia sarakkeita automaattisesti | DECISION_REQUIRED operaattorin hyväksynnällä |
| Sovelluksen kytkentä epäonnistuu | Irrota sovelluskytkentä vain erikseen hyväksytyllä muutoksella tai palauta sovittu viimeinen yhteensopiva sovellusversio; älä väitä app-rollbackin peruuttavan DB:tä | DECISION_REQUIRED |
| DB palautetaan vanhempaan pisteeseen | Write freeze ja vahinkorajaus; hyväksytty palautus, sen jälkeen delta-/idempotenssisovitus, oikeuksien perumisten ja poistopyyntöjen uudelleensovellus | BLOCKED, ei backup-/delta-näyttöä |

### Palautuksen pakolliset tarkistukset

**BLOCKED kunnes testattu:**

1. Backupin ajankohta, palautusikkuna ja ehjä palautus on todistettava; pelkkä plan-nimi ei riitä. Valittu piste voi kadottaa myöhemmät kirjoitukset, käyttöoikeusperumiset ja poistot.
2. Ennen palautusta suunnitellaan viimeisimmän tilan suojattu talteenotto ja täsmäytys. Ei tuotantodumppeja julkiseen repositorioon tai keskusteluun. Ei kirjoittamista varmistuksen päälle ennen päätöstä.
3. Testataan FK/unique/RLS/function owner/EXECUTE/default ACL ja käytännön REST-pääsy palautetussa kopiossa. Tuotannon uudelleenavaus ei saa palauttaa jo peruttuja rooleja tai poistettavia henkilötietoja käyttöön.
4. Tarkistetaan Auth-identiteetit/istunnot, Storage-binääriobjektit, salaisuuksien erillinen palautus, replikointi/subscriptionit ja sovelluksen yhteensopivuus. Tietokantabackup ei yksin sisällä Storage API -objekteja tai custom-roolien salasanoja.
5. Tietosuojaomistaja hyväksyy poistopyyntöjen/retentionin uudelleensovelluksen, QA mittaa RPO/RTO:n ja release approver hyväksyy käytön avaamisen.

Lähde [Supabase Backups](https://supabase.com/docs/guides/platform/backups): palautus voi korvata nykyisen DB-tilan ja aiheuttaa käyttökatkon; palautus uuteen projektiin ensin suojaa nykyistä tilaa, mutta mahdollinen maksullinen resurssi tarvitsee erillisen luvan. Ei valmista destruktiivista down-migraatiota eikä projektin poistoa rollbackina.

## 9. Hyväksyntäkriteerit ja omistajat

| Portti | Hyväksymisehto | Tila nyt | Hyväksyjän rooli |
|---|---|---|---|
| G1 | Project ref, organisaatio, ympäristö, alue ja PostgreSQL-versio riippumattomasti varmennettu | BLOCKED | Supabase-omistaja |
| G2 | Kaikki sovellusskeemat, grants/RLS/default ACL/function bodies ja ledger verrattu; ei ratkaisemattomia poikkeamia | BLOCKED | DB-omistaja/tietoturva |
| G3 | CK-01…04 ratkaistu, koko check läpäisee ilman sääntöjen heikennystä | FAIL | Ylläpitäjä/QA |
| G4 | PR-headin CI ajaa myös uuden migraation/testit/type-driftin; pelkkä preview ei riitä | FAIL | CI-ylläpitäjä |
| G5 | Oikean version eristetty Supabase + Auth/JWT/REST/SSR hyväksymistestit | BLOCKED | QA/tietoturva |
| G6 | Hyväksytyt liiketoimintasäännöt omistajuudelle, tiloille, arkistolle, retentionille ja idempotenssille ennen kyseisiä tauluja | DECISION_REQUIRED | Moduulien omistajat/juridinen |
| G7 | Tietosuojan DPA-, käsittelyperuste-, alue-/siirto- ja poistopolitiikkanäyttö | BLOCKED | Rekisterinpitäjä/juridinen |
| G8 | Tilikohtainen kustannusbaseline, quota, backupit ja hyväksytty budjetti | BLOCKED | Laskutusomistaja |
| G9 | RPO/RTO hyväksytty, palautusharjoitus ja oikeuksien/poistojen delta-menettely läpäisty | BLOCKED | Operointi/QA |
| G10 | Kaikkien Vercel-envien ja shared/branch/buildtime-kytkentöjen kohdevarmennus | BLOCKED | Sovellusomistaja |
| G11 | Authentication-suojaus ei heikkene | PASS tämän auditoinnin ajan | Sovellusomistaja |
| G12 | Muutoskohtainen nimenomainen tuotantolupa, release-/migration-hashit ja suorittaja | DECISION_REQUIRED | Release approver |

PASS muuttuu tarvittaessa avoimeksi, jos kohde, versio, koodi tai konfiguraatio muuttuu. Juridista hyväksyntää, varmistuksen olemassaoloa tai regionia ei voi korvata kooditestillä.

## 10. Seuraavat pienimmät tehtävät

1. **DECISION_REQUIRED:** vahvista käyttäjän aiemmin yksilöimän Supabase-projektin käyttötarkoitus ja organisaatio ilman tunnusten jakamista. **BLOCKED:** järjestä sopiva hallittu read-only-polku tai redaktoitu projektin metadata-/laskutus-/backup-toimitus.
2. **DECISION_REQUIRED:** hyväksy erikseen kolmen RLS-tiedoston pelkkä muotoilu/importtikorjaus. Auditoinnin aikana virheet vain selvitettiin.
3. **DECISION_REQUIRED:** hyväksy erillinen lisämigraation CI-kattavuuden korjaus. Älä muuta PR #2:ta hyväksytyksi vain siksi, että paikallinen testiketju on vihreä.
4. **BLOCKED:** suorita suunniteltu oikean version Supabase-yhteensopivuus- ja palautustesti, kun G1/G7/G8:n testikohtaiset ehdot ja mahdollinen kululupa on saatu.

## Lähteet

- [SUPABASE_ENVIRONMENT_AUDIT_V1](SUPABASE_ENVIRONMENT_AUDIT_V1.md), [SCHEMA_DRIFT_REPORT_V1](SCHEMA_DRIFT_REPORT_V1.md), [DATA_PROTECTION_ASSESSMENT_V1](DATA_PROTECTION_ASSESSMENT_V1.md), [COST_BASELINE_V1](COST_BASELINE_V1.md).
- [PR #2 ja sen tarkastettu commit](https://github.com/Jambovisuaalit/ghoulhouse-os-v1/pull/2), repon versioidut migraatiot ja workflow, tässä auditoinnissa toistetut paikalliset ajot.
- [Supabasen palautus- ja varmistusohje](https://supabase.com/docs/guides/platform/backups), luettu 26.12.2026 UTC.
