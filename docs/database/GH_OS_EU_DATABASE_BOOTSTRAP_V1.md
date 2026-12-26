# GH_OS_EU_DATABASE_BOOTSTRAP_V1

26.12.2026 UTC. **Valmisteltu bootstrap-ehdokas, ei tuotantoajo.** Kanoninen repositorio on `Jambovisuaalit/ghoulhouse-os-v1`.

## Kohde ja hyväksynnän raja

**PASS – omistajan tarkoitus:** käyttäjä on tässä tehtävässä yksilöinyt uuden EU-projektin nimen, project refin ja URL:n sekä ilmoittanut käyttötarkoitukseksi tuotannon ja alueeksi `eu-central-1`. Aiemman auditoinnin kysymys käyttötarkoituksesta on tältä osin vastattu. Yksityistä projektin tunnistekarttaa ei kopioida julkiseen repositorioon; tuotantoajon hyväksyjä vertaa sitä käyttäjän antamiin täsmällisiin tietoihin.

**BLOCKED – riippumaton varmennus:** ei tämän projektin sopivaa hallittua Supabase-lukuyhteyttä. Siksi ilmoitettua aluetta, organisaatiota, PostgreSQL-versiota, live-skeemaa/ledgeriä, backupeja tai laskutusta ei merkitä teknisesti varmennetuiksi. Tuoreessa Vercel-lukukierroksessa ei Supabase-resurssia/asennusta tai projektienv-riviä; muun projektin connectoria ei käytetty.

**PASS – rajoitukset:** ei yhteyttä EU-tuotantotietokantaan, ei ulkoista SQL:ää tai migraatiota, ei tuotanto-env-muutoksia, ei Vercel Authenticationin heikentämistä, ei maksullisia resursseja eikä uusia liiketoimintasääntöjä. SQL- ja manifestitestit toimivat vain disposable-muistissa/tilapäishakemistossa.

## 1. Auditoitu Git-lähtötila

| Kohde | Auditoitu versio / tila | Arvio |
|---|---|---|
| main | `e6b33d97bff7659ea63179b5e31bd8fe43f91276` | PASS nykytila luettu; ei sisällä RBAC/DB-ketjua |
| PR #1, RBAC/RLS | `86196eb1f858e98f42e8cd5970cc5a7393e96fcf`, draft → feat/auth-security-v1 | PASS katselmoitu, ei yhdistetty |
| PR #2, Database Foundation | `ff5b9f10d296d68555029b864e7e220054ab7fb9`, draft → RBAC-haara | PASS katselmoitu; pohja kahden migraation ketjulle |
| PR #3, ympäristöauditointi | `0d11fcde0cde5cdce2d2f613c0b4d51db9f4b085`, draft → DB-haara | PASS käytetään tämän bootstrap-haaran pohjana; aiemmat raportit historiallisia |
| Keskeytynyt SSR-toteutus | Erillinen paikallinen työ, ei julkaistu PR näissä avoimissa töissä | BLOCKED integraation hyväksyntä; ei kopioitu keskeneräisenä tähän |

Uusi `feat/eu-database-bootstrap-v1` säilyttää edellä mainitut työt. Ei force pushia, vanhan työn ylikirjoitusta tai hiljaista main-mergeä. Kaikki kolme olemassa olevaa PR:ää ovat edelleen omia hyväksyntöjään vaativia luonnoksia.

## 2. Neljän tarkistusvirheen korjaus

**PASS – korjattu tässä haarassa:**

| Aiempi virhe | Muutos | Turvallisuusraja |
|---|---|---|
| authorization.server.ts: re-exportien järjestys | Biomen safe import/export-organisointi | server-only säilyy, arvoviennit ja tyypit ennallaan |
| authorization.ts: muotoilu | Biomen formatter | Samat 21 permission-koodia ja fail-closed-ehdot |
| authorization.test.mjs: importtijärjestys | Biomen safe-organisointi | Samat testiasiakkaat ja väitteet |
| authorization.test.mjs: muotoilu | Biomen formatter | Ei testien tai virhe-ehtojen poistamista |

Ennen korjausta `npm run check`: exit 1, 4 errors. Korjauksen jälkeen exit 0. Ennallaan on yksi `src/lib/highlighter.tsx:96` noArrayIndexKey-**varoitus**, ei yksi korjatuista virheistä. Ei Biome-konfiguraation tai sääntöjen heikennystä.

Aiemmat raportit `SCHEMA_DRIFT_REPORT_V1.md` ja muut kuvaavat senhetkistä headia; ne eivät tarkoita, että korjaus olisi ollut jo PR #2:ssa.

## 3. Yhtenäinen versioitu migraatioketju

Ei uutta tuotanto-DDL:ää eikä aiempien tiedostojen muokkausta. `supabase/migration-manifest.json` lukitsee täsmälleen:

1. `20261225225813_gh_os_rbac_rls_foundation_v1.sql`
   - SHA-256 `5337d7221af0c7f82bb6dcd59a44d670192eb8eda7e78c63e9a0cb6ccafd777f`.
   - 8 taulua, tenant-FK:t, 7 roolia/21 oikeutta, RLS ja access-audit.
2. `20261226004501_gh_os_database_foundation_v1.sql`
   - SHA-256 `63e20c7be8cecdded39cb8dbae819960349bcc49c611a51f8e5669ef8b0eecf2`.
   - Tietokannan hallitsemat updated_at-arvot, luontiajan suojaus ja katalogien created_at.

**PASS – automaattinen tarkistus:** `scripts/database-foundation.mjs` vertaa koko SQL-tiedostolistan manifestiin ennen ajoa ja jokaisen sisällön tiivistettä ennen sen soveltamista. Puuttuva, ylimääräinen, eri järjestyksessä tai muuttunut migraatio estää testiajon. Manifesti on katselmointikontrolli, ei allekirjoitettu turvaraja käyttäjää vastaan, joka voi muuttaa myös manifestia.

**PASS – negatiiviset regressiot:** `scripts/migration-manifest.test.mjs` kopioi vain testattavan ketjun erilliseen tilapäishakemistoon ja varmistaa, että muutettu SQL ja odottamaton uusi migraatio hylätään. Se ei muuta varsinaisia migraatioita tai käytä verkkotietokantaa.

**BLOCKED – tuotantotila:** manifesti ei kerro, mitä EU-projektiin on aiemmin sovellettu. Ennen tuotantoa on luettava live-ledger ja verrattava objektit/SQL niihin. Älä aja ketjua olemassa olevien samannimisten objektien päälle tai käytä migration repairia driftin piilottamiseen. Migraatiot ovat once-per-ledger, eivät mielivaltaisesti idempotentteja CREATE-skriptejä.

## 4. Testaus ja generoidut tyypit

`npm run verify:eu` suorittaa paikallisesti fail-fast-ketjun: lint → koko repository check → next typegen → tsc → manifestin negatiiviset testit → kaikki SQL-/tenant-testit → generoitujen tyyppien drift-check → 12 palvelinvaltuutustestiä → production-build. Se ei hyväksy remote-URL:ää, muuta Verceliä tai julkaise mitään. Riippuvuusauditointi ajetaan lisäksi `npm audit --audit-level=low`.

Eristetty SQL-ketju käyttää olemassa olevaa lukittua PGlite 0.6.4:ää (PostgreSQL 19.0 WASM), ei oikeaa Supabase/GoTrue/PostgREST-ympäristöä. Uusi `supabase/tests/eu/tenant-boundaries.sql` ei ole migraatio eikä määrittele liiketoimintatauluja.

Kattavuus:

- Aiemmat 120 RLS- ja 13 metatietoassertionia säilyvät.
- Kaikkien 7 roolin × 21 oikeuden matriisi omassa organisaatiossa ja kaikkien samojen oikeuksien kielto toisessa organisaatiossa.
- Jokaiselle roolille vieraiden organisaatioiden ja audit-rivien näkymättömyys, delete-oikeuden puuttuminen ja INSERT/DELETE/TRUNCATE-granttien puuttuminen kaikista 8 taulusta.
- Roolimuutoksen ja audit-poiston oikeat epäonnistuvat SQL-operaatiot jokaisena roolina; olemassa oleva testi kattaa myös luvattomat kirjoitukset, lukemisen, eskalaation, suspendoinnin, deaktivoidun organisaation ja monijäsenyyden eristyksen.
- Tenant-jäsenyyden avaimen siirtäminen estyy; yhdistelmä-FK estää roolin myöntämisen toisen organisaation olemattomaan jäsenyyteen.
- Audit-tapahtumat ja idempotentti grant ovat aiemmassa sarjassa: yksi rivi / yksi INSERT-audit.

**PASS – generointimenetelmä:** `npm run db:types` rakentaa nämä migraatiot uuteen testitietokantaan ja lukee tyypit sen information_schema/pg_catalogista. Se suoritetaan uudelleen tässä työssä. Sama DDL tuottaa samat tyypit, joten `src/types/database.generated.ts` voi jäädä byte-for-byte ennalleen. Ei käsin keksittyä tyyppitiedostoa tai väitettä EU-liven vastaavuudesta.

**BLOCKED:** oikean EU-projektin PostgreSQL-versio ei ole varmennettu. Ennen tuotantolupaa sama ketju on todennettava erillisessä oikean version Supabase-pinossa, aidoilla rooleilla ja JWT/REST-ketjulla. Plain PostgreSQL -auth-fixtuuria ei saa ajaa Supabasen olemassa olevan auth-skeeman päälle.

## 5. CI-tavoite ja todellinen raja

**PASS:** korjaukset ovat tavallista lähdekoodia; paikallinen koko check on korjattu.

**BLOCKED kunnes todennettu:** GitHub-hosted ajot uudelle PR-headille. Aiempi workflow ajaa vain alkuperäisen RLS-migraation, joten vanha vihreä SQL-job ei todenna uutta EU-sarjaa. Täysi hosted-kattavuus edellyttää workflow-muutosta: polkusuodattimet koko ketjulle ja testit `npm run db:test`, `npm run db:types:check`, manifestitestit sekä whole-repo check.

Julkaisutyökalu on aiemmin palauttanut workflow_file_not_allowed (workflows-oikeus puuttuu). Tässä ei yritetä kiertää rajoitusta. Erillinen workflow-patch toimitetaan latauksena omistajan julkaistavaksi; sitä ei väitetä asennetuksi CI:hin tai tämän PR:n diffiksi. Ei vanhan workflow-tiedoston muuttamista ja hyväksymätöntä “kaikki CI läpäisee” -väitettä.

## 6. Auth- ja env-valmistelu

Erillinen [Auth/env-handoff](EU_AUTH_ENVIRONMENT_HANDOFF_V1.md) määrittelee pyyntökohtaisen SSR-asiakkaan, getUser/permission-RPC-rajat, kutsupohjaisen aktivoinnin, private/no-store-evästerotaation, callback-allowlistin ja ympäristökohtaisen kaksivaiheisen käyttöönoton. Tämä ei aktivoi Authia eikä yhdistä keskeneräistä SSR-haaraa.

## 7. Backup, kustannukset ja tietosuoja

**BLOCKED:** uuden EU-projektin nykyinen Supabase-plan, compute, kiintiöt, laskut, Spend Cap, viimeinen onnistunut backup ja PITR-ikkuna eivät ole luettavissa. [COST_BASELINE_V1](COST_BASELINE_V1.md) sisältää 26.12.2026 luetun julkisen hinnaston; se ei muutu tilikohtaiseksi näytöksi projektin nimeämisellä. Pro-esimerkki noin 25 USD/kk olettaa yhden Micron, käytettävissä olevan organisaation compute-krediitin eikä ylityksiä/lisäosia. PITR ja toinen testiympäristö voivat lisätä kustannuksia, eikä niitä luoda tässä.

**DECISION_REQUIRED:** omistaja hyväksyy todellisen kuukausibudjetin, RPO/RTO:n ja retentionin. **BLOCKED:** viimeisen backupin/palautusikkunan ja mitatun palautusharjoituksen näyttö puuttuu. PostgreSQL-backup ei yksin sisällä Storage API:n binääriobjekteja tai kaikkia Auth/ulkoisia asetuksia.

**PASS – alueen omistajailmoitus:** `eu-central-1` on käyttäjän ilmoittama. **BLOCKED – tekninen todiste:** hallintatiedon alue-/org-/versionäkymä puuttuu. **DECISION_REQUIRED:** DPA:n soveltuminen, käsittelyperusteet, alikäsittelijät ja kansainväliset siirrot. EU-tietokanta ei yksin riitä: Vercelin viimeksi luettu funktion oletusalue iad1 on USA:ssa; mitään alueasetusta ei muuteta tämän tehtävän nimissä. Katso [DATA_PROTECTION_ASSESSMENT_V1](DATA_PROTECTION_ASSESSMENT_V1.md).

## 8. Tuotantomigraation hyväksyntäpaketti – ei ajolupa

Hyväksyjän tulee saada yhtenä pakettina:

| Portti | Vaadittava näyttö | Tila nyt |
|---|---|---|
| Kohde | Omistajan täsmällinen EU-project ref + hallintatiedon org/region/PG-versio, UTC-lukuaika | Omistajan tarkoitus PASS; tekninen varmennus BLOCKED |
| Lähtötila | Täysi read-only-skeema-, grants/RLS/default ACL/function body -vertailu ja ledgerin rivit | BLOCKED |
| Release | PR-head SHA, tämän manifestin 2 tiedostoa/hashiä, katselmoitu diff ja nimetty suorittaja | Ehdokas valmisteltu; lopullinen hyväksyntä DECISION_REQUIRED |
| Laatu | Kaikki paikalliset tarkistukset sekä juuri PR-headin hosted CI mukaan lukien koko migraatioketju | Paikallinen näyttö raportoitava, hosted-kattavuus ei oletettu |
| Oikea eristetty pino | Samalla PG-versiolla migraatiot, Auth/JWT/REST/SSR, tenant-eristys ja audit | BLOCKED |
| Palautus | Backupin aikaleima/ID, RPO/RTO, palautusharjoituksen tulos ja delta-menettely | BLOCKED |
| Tietosuoja/talous | DPA/region/koko tiedonsiirtoketju, budget, quota, retention | BLOCKED / DECISION_REQUIRED |
| Muutoslupa | Erillinen nimenomainen lupa vain yksilöidylle migraatiolle ja erillinen lupa sovelluksen kytkennälle | EI ANNETTU |

### Suorituksen pysäytysehdot

Väärä kohde, muuttunut hash, odottamaton ledger-rivi, olemassa oleva erilainen taulu, epäonnistunut testi/backup, avoin region/siirtoasia tai puuttuva lupa → STOP. Ei automaattista linkitystä käyttäjän antamaan production-refiin, ei migration repairia, RLS:n poistamista tai service-role-fallbackia.

### Palautussuunnitelma

1. **Paikallinen:** hävitä testimuisti, rakenna samoilla manifestihasheilla uudelleen; ei ulkoista vaikutusta.
2. **Eristetty Supabase-testi:** hyväksytty synteettinen baseline/backup palautetaan erilliseen sallittuun kohteeseen, mitataan RPO/RTO ja tarkistetaan FK/PK/RLS/grants/function owner/audit. Ei maksullisen palautusresurssin luontia ilman kululupaa.
3. **Tuotannossa ennen migraatiota:** viimeisen onnistuneen backupin ja restore-ikkunan varmennus, tarvittava write freeze ja suojattu baseline. Kustannus-, käyttökato- ja palautuslupa erikseen.
4. **Virhe ennen commitia:** pysäytä ja varmista transaction-/ledger-rollback oikealla työkalulla. Ei seuraavan migraation ajoa tai ledgerin käsin korjausta epäselvässä tilassa.
5. **Commitin jälkeen:** arvioi katselmoitu forward-fix vs. hyväksytty backup-palautus. Ei automaattista down/drop-migraatiota; lisätyt aikaleimat/audit eivät ole arvotonta poisheitettävää tietoa.
6. **Palautuksen jälkeen:** täsmäytä palautuspisteen jälkeiset kirjoitukset, perutut roolit ja poistopyynnöt; varmista, ettei aiemmin poistettu pääsy palaudu. DB-palautus ei peruuta env-/Auth-/Storage-/sovellusversiota automaattisesti. Sovellusrollback ei peruuta DB:tä.
7. QA, tietoturva/rekisterinpitäjä ja release approver hyväksyvät uudelleen avaamisen. Vercel Authentication säilyy päällä.

## 9. Hyväksyntäkriteerien tulkinta

- “Kaikki CI-tarkistukset läpäisty”: ei korvata paikallisella ajolla tai pelkällä Vercel READYllä. Täysi hosted-kattavuus ja sen tulos raportoidaan sellaisena kuin havaittu.
- “Kaikki SQL- ja käyttöoikeustestit läpäisty”: toteutetun eristetyn sarjan tulos on raportoitavissa; se ei tarkoita kaikkia mahdollisia hyökkäyksiä eikä hyväksy oikean Supabase-pinon testaamatta jättämistä.
- Käyttäjän viimeinen ehto katkesi kohtaan “Ei organisaatiorajojen ylittäviä”. Tämä työ testaa tenant-rajan ylittävien luku-/permission-/roolimuutosoperaatioiden kieltoa, mutta ei arvaa puuttuvaa tekstiä valmiiksi tai anna siitä hyväksyntää.

**NO-GO tuotantoon**, kunnes yllä olevat tekniset, hosted-CI-, yksityisyys-, palautus- ja nimenomaisen luvan portit on todistetusti suljettu. Tämä ei väitä havaittua tietovuotoa; se estää varmentamattoman bootstrapin.

## 10. Tässä työssä todennettu testinäyttö

- **PASS:** neljä check-virhettä toistettu ennen korjausta (exit 1, 4 errors); korjauksen jälkeen koko `npm run check` / `verify:eu` läpäisee. Yksi aiempi highlighter-varoitus on ennallaan.
- **PASS:** `npm run verify:eu`, Node 26.15.1: lint, check, route typegen, tsc, 2/2 manifestin negatiivista testiä, **632 SQL-assertionia**, tyyppien drift-tarkistus, **12/12** palvelinvaltuutustestiä ja production-build.
- **PASS:** `npm run db:types` ajettiin uudelleen: tyypit saatiin testitietokannasta; tiedosto jäi samaksi, koska DDL ei muuttunut. Molemmat migraatiot ja package-lock pysyivät muuttumattomina.
- **PASS:** `npm audit --audit-level=low`: 0 ilmoitettua haavoittuvuutta. Ei väitettä tuntemattomien haavoittuvuuksien puuttumisesta.
- **PASS:** paikallinen selain-smoke kolmessa koossa (1920×1080, 768×1024, 390×844); navigaatio, teemat, redirectit ja 404. Axe neljässä koossa ja kahdessa teemassa: 0 rikkomusta 8 yhdistelmässä. Tämä koskee muuttumatonta pohjakäyttöliittymää, ei live-Supabase-E2E:tä.
- **BLOCKED:** koko uuden EU-sarjan hosted-CI-kattavuus vaatii omistajan asentaman workflow-patchin. Vanhat hosted-checkit raportoidaan PR:n yhteydessä erikseen, niitä ei käytetä todisteena koko uudesta SQL-ketjusta.
- **BLOCKED:** EU-tuotannon liveauditointi, oikean version eristetty Supabase-/Auth-/REST-/SSR-hyväksymistesti, backup-palautusharjoitus ja asiakaskohtainen kustannus-/tietosuojahyväksyntä.

Uuden tenant-testin kehityksessä FK:n RESTRICT esti aluksi identiteettimuutoksen ennen audit-triggeriä. Testi korjattiin erottamaan nämä kaksi pääsyrajaa: testin disposable-ympäristössä lapsimääritys poistetaan ennen nimenomaisen identity-triggerin tarkastusta, ja tenant-FK:n oma estotesti on erillinen. Tuotannon skeemaa tai rajoitteita ei muutettu testin läpäisemiseksi.

## 11. Muutetut tiedostot

- `src/lib/auth/authorization.ts`, `authorization.server.ts`, `supabase/tests/rbac/authorization.test.mjs`: vain hyväksytyt formatter-/vientijärjestyskorjaukset.
- `supabase/migration-manifest.json`: olemassa olevien kahden migraation järjestys ja tiivisteet.
- `scripts/database-foundation.mjs`: manifestin validointi ja uusi SQL-testisarja.
- `scripts/migration-manifest.test.mjs`: changed-SQL / unexpected-file -hylkäysregressiot.
- `supabase/tests/eu/tenant-boundaries.sql`: synteettinen kaikkien roolien tenant-eristysmatriisi ja suorat kielletyt operaatiot.
- `scripts/verify-eu-bootstrap.mjs`, `package.json`: paikallinen fail-fast-tarkistuskomento.
- `docs/database/GH_OS_EU_DATABASE_BOOTSTRAP_V1.md`, `EU_AUTH_ENVIRONMENT_HANDOFF_V1.md`: hyväksyntä-/palautus- ja Auth/env-valmistelu.

Workflow-patch on erillinen lataus, ei commitoitu workflow-muutos tai lupa sen tuotantovaikutuksille. Korjaamattomia liiketoimintavaatimuksia ei korvata uusilla tauluilla.
