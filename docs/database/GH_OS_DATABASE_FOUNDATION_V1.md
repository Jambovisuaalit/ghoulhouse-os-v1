# GH_OS_DATABASE_FOUNDATION_V1

26.12.2026 – tekninen ehdokas, ei tuotantoon hyväksytty.

## Toimituksen rajaus ja päätös

**GO: olemassa olevan identiteetti-/käyttöoikeusperustan eristetty tekninen katselmointi. NO-GO: tuotantokytkentä ja liiketoimintatietojen käyttöönotto.**

Työ pohjautuu olemassa olevaan `feat/rbac-rls-foundation-v1`-haaraan, commit `86196eb1f858e98f42e8cd5970cc5a7393e96fcf`, ja säilyttää alkuperäisen RLS-migraation muuttumattomana. Uusi haara `feat/database-foundation-v1` on tarkoitettu PR:ksi tätä perustaa vasten. Ei automaattista mergeä, tuotantopromootiota tai migraatioajoa ulkoiseen tietokantaan. Keskeytynyt SSR-työ säilyy erillisessä checkoutissa eikä sisälly tähän toimitukseen.

Kahdeksan taulun RLS-malli on **olemassa oleva luonnos**, ei väite hyväksytyistä liiketoimintavaatimuksista. Mainista tai RLS-haarasta ei löytynyt hyväksyttyä CRM-, tuotanto-, talous- tai HR-tietomallia. Siksi niille ei luoda spekulatiivisia tauluja, tiloja, omistajaroolia tai säilytysaikoja.

## Auditoitu nykytila – havainto vs. avoin tieto

| Kohde | Havainto | Varmennuksen raja |
|---|---|---|
| GitHub-main | Etä-main `e6b33d97bff7659ea63179b5e31bd8fe43f91276` | Paikallista julkaisematta jäänyttä CI-committia ei lasketa etä-mainiksi |
| Repon tietokanta | Yksi alkuperäinen versioitu RLS-migraatio, kahdeksan taulua, seitsemän roolia ja 21 oikeutta | Luonnos, ei todiste siitä että migraatio olisi missään live-tietokannassa |
| Muu konfiguraatio | Ei supabase/config.toml-tiedostoa tai hyväksyttyjä liiketoimintaskeemoja tarkastetussa haarassa | Ei alustettu tuotantoyhteyttä tai remote-linkitystä |
| Live-Supabase | Käyttäjä on yksilöinyt projektin, mutta sille ei ole tämän tehtävän käytössä hallittua lukuyhteyttä | Live-tauluja, aluekoodia, versioita, extensioneita, migraatiohistoriaa, RLS-advisoreita tai backuppeja ei voitu vahvistaa |
| Vercel-yhteys | Projektin Supabase-Marketplace-resurssilista oli tyhjä eikä tarkoitukseen sopivaa liitettyä hallintayhteyttä löytynyt | Tämä ei todista ulkopuolisen Supabase-projektin puuttumista tai tyhjyyttä |
| Avain | Publishable-avain ei ole hallintarajapinnan tai tietokannan omistajan tunniste | Arvoja ei tallennettu, käytetty pyyntöihin, commitoitu tai tulostettu |
| Sijainti ja laskutus | Ei tilikohtaista näyttöä | Supabase-URL:stä ei päätellä aluetta tai hintaa; Vercelin Pro-tilaus ei kerro Supabase-tilausta |

Aiemman RLS-dokumentin väite live-projektin tyhjistä tauluista on aiemman työn kuvaus, ei tämän auditoinnin itsenäisesti vahvistama havainto. Ennen käyttöönottoa on verrattava oikeaa skeemaa ja migraatiohistoriaa tähän ehdokkaaseen.

## Toteutetut tekniset muutokset

1. Lisämigraatio `20261226021439_gh_os_database_foundation_v1.sql`:
   - Katalogitauluille roles, permissions ja role_permissions `created_at`.
   - Kuudelle päivitettävälle taululle DB:n hallitsema `updated_at`.
   - Invoker-triggeri säilyttää luontiajan, muuttaa muokkausajan vain aidon rivimuutoksen yhteydessä eikä hyväksy aikaleiman väärentämistä.
   - Ei muutoksia käyttöoikeuksiin, tenant-rajoihin, liiketoimintatiloihin tai alkuperäisiin avaimiin.
   - Grant/revoke-muotoisella membership_rolesilla on jo granted_at; append-only audit_logsilla occurred_at. Niille ei lisätä harhaanjohtavaa normaalia muokkausaikaa.
   - Olemassa olevien rivien uudet aikaleimat ovat migraation backfill-aika, eivät rekonstruoitu historiallinen totuus.
2. Eristetty PostgreSQL-migraatiotesti ja tyypitysgeneraattori. Ajuri ei hyväksy tietokanta-URL:ää vaan luo aina uuden muistissa olevan PGlite-tietokannan.
3. `src/types/database.generated.ts`: Row-, Insert-, Update-, julkisten FK-suhteiden ja RPC:n tyypit luetaan PostgreSQL:n tietosanastosta, ei kirjoiteta käsin. Tiedostossa on lähdemigraatioiden SHA-256-tiivisteet ja drift-tarkistus.
4. [ER-diagrammi](ER.mmd), [tietosanasto](DICTIONARY.md), tämä päätös-/käyttöönottoasiakirja sekä vain metatietoja lukeva [live-inventaarion SQL](../../supabase/audit/database-inventory.sql).

## Vaatimuskohtainen kattavuus

| Vaatimus | Toteutus / tila |
|---|---|
| UUID | organizations/audit_logs UUID-PK, profiles Auth-UUID, jäsenyyksien UUID-yhdistelmäavaimet. Jaetuilla rooli-/oikeuskatalogeilla on olemassa olevat vakaat tekstikoodit; kaikkien katalogiavainten UUID-muunnos vaatii päätöksen |
| Organisaatioeristys | Tenant-FK:t, jäsenyyteen sidotut roolit ja RLS. Profiles on vain oma minimaalinen identiteetti; katalogit tarkoituksellisesti jaettuja |
| FK:t ja UNIQUE | Olemassa olevat FK:t, PK:t ja yhdistelmä-PK:t säilytetty. Ei oletettua globaalia yksilöllisyyttä esim. organisaation nimelle |
| Indeksit | PK-indeksit, memberships(profile_id,organization_id), audit_logs(organization_id,occurred_at DESC). Ei tarpeettomia kuormasta irrallisia indeksejä; moduulikohtaiset kyselyt ja EXPLAIN-testit odottavat käyttötapauksia |
| Luonti- ja muokkausaika | Teknisesti täydennetty kuudelle päivitettävälle taululle; muuttumattomilla riveillä tapahtuma-/myöntämisaika |
| Omistajuus | Tenant- ja identiteettisidos kuvattu. Liiketoimintavastuuhenkilöt ja niiden siirto-oikeus **PÄÄTETTÄVÄ** |
| Tilahistoria | Nykyinen membership/organization/grant-tilan ennen/jälkeen-audit säilytetty ja testattu. Moduulien tilat ja sallitut siirtymät **PÄÄTETTÄVÄ** |
| Arkistointi | Nykyinen organisaation deaktivointi ja jäsenyyden suspendointi kuvattu; ne eivät ole GDPR-poisto. Yleinen soft delete, palautus ja säilytys **PÄÄTETTÄVÄ** |
| Audit | Nykyiset pääsynhallinnan triggerit. Kaikkien liiketoimintaoperaatioiden, lukujen ja kieltojen auditointivaatimukset sekä ulkoinen muuttumaton loki **PÄÄTETTÄVÄ** |
| Idempotenssi | Jäsenroolin toistettu myöntö `ON CONFLICT` on testattu: yksi rivi, yksi INSERT-audit. Yleinen liiketoimintakomentojen idempotency-key, payload-konflikti ja säilytys **PÄÄTETTÄVÄ**; ei julkista admin/provisionointirajapintaa |
| Generoidut TS-tyypit | Luettu eristetystä ehdokastietokannasta. Ei väitettä että vastaisivat remote-tuotantoa; ei Supabase CLI:n generoima tiedosto |
| Supabase-liveauditointi | **ESTYNYT** tarkoitukseen sopivan hallitun lukuyhteyden puuttuessa |
| Alue, tietosuoja ja kustannus | Dokumentoidut hyväksymisportit, **EI VARMENNETTU** tilikohtaisesti |

## Päätökset ennen liiketoimintamigraatioita

| Tunnus | Päätös ja tarvittava näyttö | Päättäjä |
|---|---|---|
| DB-01 | Onko yksilöity Supabase-projekti testi vai tuotanto; kuka hallitsee sitä? | Projektin omistaja |
| DB-02 | Täsmällinen AWS-aluekoodi; saako data poistua EU:sta/ETA:sta; palvelujen, backupien, lokien ja tukitietojen sijaintirajat | Omistaja + tietosuojavastaava |
| DB-03 | Rekisterinpitäjä/käsittelijät, käsittelyperusteet, DPA, alikäsittelijät ja siirtomekanismit; tarvitaanko DPIA | Tietosuojavastaava/juridinen |
| DB-04 | Hyväksytyt moduulikohtaiset entiteetit, pakolliset kentät ja suhteet; ei generistä JSONB-bisnestietovarastoa päätösten korvikkeeksi | Moduulien vastuuhenkilöt |
| DB-05 | Kuka omistaa tietueen, voiko omistajan vaihtaa ja mihin organisaatioon/profiiliin omistajuus viittaa | Moduulien vastuuhenkilöt |
| DB-06 | Sallitut tilat, siirtymät ja siirtymäoikeudet; vaadittava muutossyy ja historiatiedon sisältö | Moduulien vastuuhenkilöt |
| DB-07 | Tietoluokkakohtaiset säilytysajat, arkistointi, palautus, pysyvä poisto, legal hold ja anonymisointi; myös Auth/profiili/FK-ketju | Juridinen + tietosuojavastaava |
| DB-08 | Idempotenssin organisaatio/operatio/avain-scope, avaimen elinikä, sama avain eri payloadilla ja sivuvaikutukset | Integraatioiden omistaja |
| DB-09 | RPO/RTO, backup/PITR-tarve, palautustestin hyväksymiskriteerit ja Storage-objektien varmistus | Operointi |
| DB-10 | Nykyinen Supabase-plan, compute, levy, egress, MAU, branching/replicas, add-onit, kuukausibudjetti ja hälytysrajat | Laskutusomistaja |
| DB-11 | Sovelletaanko UUID-vaatimusta myös jaettuihin katalogeihin ja liitostauluihin vai säilytetäänkö nykyiset luonnolliset/yhdistelmäavaimet | Arkkitehtuurin hyväksyjä |
| DB-12 | Tarvitaanko profiili-/katalogimuutosten, tietojen lukemisen tai kieltojen audit; operaattorin actor_id:n sitominen; lokien muuttumattomuus | Tietoturva + moduulien omistajat |

## Sijainti ja tietosuoja – tarkistettavat faktat

Supabase-projekti on yhdessä ensisijaisessa alueessa, mutta todellinen alue on vahvistettava projektin hallintatiedoista. Yleinen Europe-ryhmä ei yksin todista EU-sijaintia: dokumentaatio mainitsee myös Lontoon ja Zürichin. Alue ei ole sama asia kuin GDPR-vaatimustenmukaisuus. [Alueet](https://supabase.com/docs/guides/platform/regions), [GDPR-ohje](https://supabase.com/docs/guides/security/gdpr-compliance).

Tarkista DPA ja alikäsittelijät, ensisijainen DB/Auth/Storage, backupit, lokit/telemetria/tuki ja kaikki Verceliin tai muihin integraatioihin siirtyvä data. Palveluntarjoajan ohje ei korvaa organisaation omaa käsittelyperusteiden, rekisteröidyn oikeuksien tai HR-/taloustiedon säilytyksen hyväksyntää. [DPA](https://supabase.com/legal/customer-resources/data-processing-addendum).

Alueen vaihtaminen vaatii Supabasen dokumentaation mukaan uuden projektin ja migraation. Tässä ei valittu aluetta tai luotu maksullista projektia. Ennen tuotantokytkentää on tarkistettava myös sovelluksen laskennan sijainti ja rajat ylittävät siirrot, ei vain tietokanta.

## Kustannukset – ajantasainen hinnasto ei ole tilikohtainen kustannusvarmennus

Julkiset dokumentit tarkistettu 26.12.2026:

- Pro-esimerkissä organisaatiomaksu on 25 USD/kk ja maksettuihin suunnitelmiin sisältyy yhteensä 10 USD/kk compute-krediittiä, ei erillinen krediitti jokaiselle projektille.
- Micro compute 0,01344 USD/h (~10 USD/kk), Small 0,0206 USD/h (~15 USD/kk). Compute laskutetaan käyntituntien perusteella käytöstä riippumatta. [Compute-hinnat](https://supabase.com/docs/guides/platform/manage-your-usage/compute).
- Esimerkki vain oletuksilla Pro + yksi Micro koko kuukauden + käyttämätön organisaation compute-krediitti + ei ylityksiä/add-oneja: noin 25 USD/kk. Toinen Micro-projekti kasvattaa compute-kulua noin 10 USD/kk. Nämä eivät ole tämän tilin kustannusarvioita tai ostosuosituksia.
- Spend Cap ei kata esimerkiksi compute-, branching/replica compute-, IPv4- tai PITR-maksuja; se ei ole yleinen kuukausibudjetin katto. [Kustannusrajat](https://supabase.com/docs/guides/platform/cost-control).
- Pro:n päivittäinen backup-retentio on dokumentaation mukaan 7 päivää; PITR on erillinen lisäosa. Päivittäinen tietokantabackup ei sisällä Storage API:n binääriobjekteja. [Backupit](https://supabase.com/docs/guides/platform/backups).

Todellinen arvio vaatii nykyisen tilauksen ja laskutusjakson, projektien compute-koot, krediittien jaon, toteutuneet levy/IOPS/throughput-, egress-, MAU-, Realtime-, Storage- ja add-on-kulut sekä vero-/valuuttakäsittelyn. Ei vahvistettua budjettia → ei kustannus-GO:ta. Tässä ei ostettu palvelua tai muutettu tilausta.

## Migraatiot ja idempotenssin rajaus

Järjestys:

1. `20261226021432_gh_os_rbac_rls_foundation_v1.sql` – olemassa oleva RLS-perusta; tiedoston sisältöä ei muutettu.
2. `20261226021439_gh_os_database_foundation_v1.sql` – tekniset aikaleimat, yksityinen invoker-triggeri; ei uusia tauluja tai myönnettyjä käyttöoikeuksia.

Migraatiot ovat järjestyksessä kerran migraatioledgerin kautta sovellettavia, eivät mielivaltaisesti uudelleenajettavia `IF NOT EXISTS`-skriptejä. Osittain tai eri tavalla olemassa olevaa remote-skeemaa ei hiljaisesti hyväksytä. Live-`migration list` ja schema diff on sovitettava ennen käyttöä. Uusi timestamp on deterministinen ehdokasversio, ei tässä työssä Supabase CLI:llä generoitu nimi. Älä nimeä tai muuta jo sovellettua migraatiota; tarvittaessa korjataan seuraavalla migraatiolla.

Lisämigraatio on transaktion sisällä. Ei destruktiivista down-migraatiota. Palautusstrategia on katselmoitu korjaava migraatio tai erikseen testattu backup-palautus, ei tuotannon aikaleima-/audit-tietojen pudottaminen automaattisesti.

## Eristetty testaus ja tyyppien toistettavuus

```sh
npm ci --ignore-scripts
npm run db:test
npm run db:types
npm run db:types:check
node --experimental-strip-types --test supabase/tests/rbac/authorization.test.mjs
npm run lint
npm run check
npx --no-install next typegen
npx --no-install tsc --noEmit
npm audit --audit-level=low
npm run build
```

Uusi lukittu dev-riippuvuus: `@electric-sql/pglite` 0.6.4. PostgreSQL 19.0 WASM-moottori ajaa migraatiot ja oikeat SQL-RLS-testit eristetyssä muistissa. Ei verkkotietokantaa, oikeaa asiakasdataa, tuotantotunnusta tai käyttäjän antamaa avainta. Alkuperäiset 120 RLS-väitettä ajetaan lisämigraation jälkeen; tekninen jatkotesti lisää 13 väitettä (yhteensä 133). Testivirhe katkaisee ajon; odottamattomia SQL-virheitä ei sivuuteta.

PGlite-testi ei ole sama kuin projektin oma PostgreSQL-versio, Supabase Auth, PostgREST tai deployattu SSR. Alkuperäisen RLS-version PostgreSQL 17 -CI-näyttö ei yksin varmista uutta lisämigraatiota. Ennen tuotantoa koko ketju on ajettava erillisessä Supabase-testiympäristössä projektin oikealla PostgreSQL-versiolla, oikeilla rooleilla, extensioneilla ja Auth/JWT/REST-ketjulla.

Tyyppigeneraattori lukee `information_schema`- ja `pg_catalog`-metatiedot juuri migroidusta muistissa olevasta tietokannasta. Ei tekstiparsintaa SQL:stä tai käsin keksittyjä tietokantatyyppejä. Generointi kattaa kahdeksan public-taulua, public-FK:t ja julkisen permission-RPC:n. Auth-skeeman tyyppejä ei generoida. Tuntemattomat sarake-/funktiotyypit katkaisevat generoinnin. Kirjoitusoikeuksia tai RLS-lupia ei mallinneta TypeScript Insert/Update -rakenteeseen.

`db:types:check` rakentaa ehdokasskeeman uudelleen ja vertaa tulosta tiedostoon sekä migraatiotiivisteisiin. Ajuri on tälle perustalle rajattu generaattori, ei lupaus täydestä Supabase CLI -yhteensopivuudesta kaikille tuleville skeemoille. `CREATE VIEW`, enum, monimutkaisempi RPC tai uudentyyppinen FK edellyttää generaattorin laajennusta ja testejä.

## Ennen tuotantoa vaadittava näyttö

1. Projektille sopiva hallittu read-only-yhteys tai omistajan toimittama salaisuuksista ja asiakasdatasta puhdistettu metadataexport. Älä lähetä DB-salasanaa, service-role-avainta tai access tokenia keskusteluun.
2. Varmennettu projekti-/alue-/laskutusmetadata ja hyväksytty tietosuoja-/budjettipäätös.
3. Skeema-, RLS-, grants-, extension- ja migraatiovertailu. `supabase/audit/database-inventory.sql` on vain tarkastettava metadatakyselypaketti; sitä ei ajettu remoteen. Se ei paljasta aluetta tai hintaa eikä lue käyttäjä-/asiakasrivejä.
4. Päätöslistan moduulikohtaiset säännöt ennen liiketoimintatauluja.
5. Molempien migraatioiden eristetty Supabase-ajo, pääsyrajatestit, palautustesti ja tarvittaessa uusien tyyppien generointi oikeasta eristetystä Supabase-tietokannasta.
6. Erillinen nimenomainen hyväksyntä tuotantokytkentään ja migraatioon. Vercel Authentication pysyy päällä.

## Tämän toteutuksen testinäyttö

- `npm ci --ignore-scripts`: PASS, uusi dev-riippuvuus ja lockfile asentuvat puhtaasti. Muun pohjasovelluksen riippuvuusversioita ei muutettu.
- `npm run db:test`: PASS, PostgreSQL 19.0 / PGlite 0.6.4, 133 assertionia ja molemmat migraatiot vain eristettyyn muistiin. Myös read-only-inventaarion kyselyt suoritettiin ehdokasskeemaa vasten.
- `npm run db:types` ja `npm run db:types:check`: PASS, kahdeksan taulua generoitu katalogista ja tarkistettu uudelleen.
- Olemassa olevat palvelinvaltuutustestit: PASS, 12/12.
- `npm run lint`: PASS, yksi ennestään oleva highlighterin indeksin React-key-varoitus.
- Uusien JavaScript-/TypeScript-/manifestitiedostojen `biome check`: PASS.
- `npm run check` koko repossa: **FAIL, neljä ennestään olevaa diagnostiikkaa kolmessa muuttumattomassa tiedostossa**: authorization.server.ts:n importtijärjestys, authorization.ts:n muotoilu, authorization.test.mjs:n importtijärjestys ja muotoilu. Sama epäonnistuminen vahvistettiin erikseen lukemalla näiden tiedostojen sisältö alkuperäisestä `86196eb`-commitista Biomen stdin-tarkistukseen. Ei uusia virheitä eikä sääntöjen ohituksia; tätä ei raportoida vihreänä koko repon tarkistuksena.
- `next typegen`, `tsc --noEmit`, `npm audit --audit-level=low` ja `npm run build`: PASS Node 26.15.1:llä. Audit ilmoitti 0 tunnettua haavoittuvuutta.
- GitHub-hosted SQL-ajosta ei tässä muutoksessa väitetä näyttöä. Olemassa oleva workflow luettelee vain alkuperäisen migraation, joten se ei automaattisesti kata lisämigraatiota. `npm run db:test` ja `db:types:check` on liitettävä CI:hin erillisellä workflow-muutoksella; workflow-tiedostoja ei muutettu tässä PR:ssä.
- Tuotannon tai live-Supabasen toiminnallisuutta ei testattu, ympäristömuuttujia ei asetettu eikä Vercel Authenticationia muutettu.
- Olemassa oleva paikallinen Playwright-regressio: PASS, 1920×1080, 768×1024 ja 390×844; navigaatio, teemat, redirectit ja 404. Axe: 0 rikkomusta kahdeksassa koko/teema-yhdistelmässä. Tämä koskee muuttumatonta pohjakäyttöliittymää, ei tietokannan live-E2E-ketjua.

## Muutetut tiedostot

- `package.json`, `package-lock.json` – lukittu eristetty testiajuri ja testaus/generointikomennot.
- `supabase/migrations/20261226021439_gh_os_database_foundation_v1.sql` – aikaleimojen tekninen lisämigraatio.
- `supabase/tests/database/foundation-test.sql` – lisämigraation ja toistetun roolimyönnön SQL-testit.
- `supabase/audit/database-inventory.sql` – vain metatietoja lukeva kyselypaketti.
- `scripts/database-foundation.mjs` – muistissa olevan PostgreSQL:n ajuri ja katalogipohjainen tyyppigenerointi.
- `src/types/database.generated.ts` – tietokannasta generoitu ehdokasskeeman tyyppikuvaus.
- `docs/database/ER.mmd`, `DICTIONARY.md`, `GH_OS_DATABASE_FOUNDATION_V1.md` – ER, tietosanasto, auditin rajaus ja päätösluettelo.
