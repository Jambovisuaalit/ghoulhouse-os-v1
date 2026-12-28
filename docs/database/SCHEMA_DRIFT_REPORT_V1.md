# SCHEMA_DRIFT_REPORT_V1

26.12.2026 UTC. Vertailtava ehdokas: PR #2 head `ff5b9f10d296d68555029b864e7e220054ab7fb9`. Menetelmä ja luokitusten määritelmä: [ympäristöauditointi](SUPABASE_ENVIRONMENT_AUDIT_V1.md).

## 1. Live-driftin johtopäätös

**BLOCKED:** live-skeemaa ei saatu luettua, joten driftin suuntaa, määrää tai puuttuvia objekteja ei tiedetä. Ei väitettä “ei driftiä”, “tuotanto on tyhjä” tai “migraatiot ovat soveltamatta”. Eristetty rekonstruointi, dokumentaatio ja onnistunut Vercel-build eivät vastaa live-vertailua.

**PASS:** ehdokkaan lähtökohta on rekonstruoitu todellisessa paikallisessa PostgreSQL 19.0 WASM -moottorissa (PGlite 0.6.4). Moottorin versio ei ole Supabase-projektin PostgreSQL-versio.

## 2. Muuttumattomat migraatiot ja hashit

| Versio | Tehtävä | Ehdokastiedoston SHA-256 | Paikallinen tila | Live-tila |
|---|---|---|---|---|
| 20261225225813 | RBAC_RLS_FOUNDATION_V1, 8 taulua ja RLS | `5337d7221af0c7f82bb6dcd59a44d670192eb8eda7e78c63e9a0cb6ccafd777f` | PASS | BLOCKED |
| 20261226004501 | GH_OS_DATABASE_FOUNDATION_V1, aikaleimat/triggeri | `63e20c7be8cecdded39cb8dbae819960349bcc49c611a51f8e5669ef8b0eecf2` | PASS | BLOCKED |

Polut: `supabase/migrations/<versio>_*.sql`. Hashit tarkistettiin tiedostoista ja `db:types:check`-ajosta. **PASS:** alkuperäisen RLS-migraation sisältöä ei muutettu PR #2:ssa. **BLOCKED:** live-ledgerin rivit ja ajettujen migraatioiden sisältövertailu puuttuvat. Supabasen ledger ei välttämättä tallenna samoja hash-kenttiä: vertaillaan saatavilla olevat versiot/nimet/statements ja tosiasialliset objektimäärittelyt, ei oleteta tiettyä hash-saraketta.

Muistitestissä `supabase_migrations.schema_migrations` puuttuu, koska testiajuri ajaa SQL-tiedostot suoraan. Tämä on **PASS rajauksen tunnistamiselle**, ei migraatioledgerin tai uudelleenajon hyväksymistesti. Tuotantoketju tarvitsee oikean migraatiotyökalun ja ledgerin.

## 3. Ehdokas vs. live -vertailumatriisi

| Kohde | Katalogista todennettu ehdokas | Paikallinen | Live-vertailu |
|---|---|---|---|
| Sovellusskeemat | public + gh_private; auth on testifixtuuri, ei oikea GoTrue-skeema | PASS | BLOCKED |
| Taulut | organizations, profiles, memberships, roles, permissions, role_permissions, membership_roles, audit_logs | PASS | BLOCKED |
| Sarakkeet | Yhteensä 39; taulukohtaiset määrät jäljempänä | PASS | BLOCKED |
| Pääavaimet | 8 PK:ta, joista osa yhdistelmäavaimia | PASS | BLOCKED |
| Viiteavaimet | 8 FK:ta mukaan lukien profiles → auth.users ja membership_roles → memberships yhdistelmäavaimella | PASS | BLOCKED |
| CHECK-rajoitteet | 5: nimien pituudet, membership status, role-/permission-koodimuoto | PASS | BLOCKED |
| Indeksit | 10: 8 PK-indeksiä + memberships_profile_idx + audit_logs_org_time_idx | PASS | BLOCKED |
| RLS | 8/8 tauluissa enabled; FORCE RLS ei käytössä | PASS, ehdokasmallin mukainen | BLOCKED |
| Policyt | 9: 8 SELECT-policyä + profiles_update | PASS | BLOCKED |
| Funktiot | publicissa 1, gh_privatessa 4; tyypit jäljempänä | PASS | BLOCKED |
| Triggerit | 9 ei-sisäistä triggeriä: 3 audit + 6 updated_at | PASS | BLOCKED |
| Roolipohjat / permission-katalogi | 7 roolia, 21 oikeutta; ei delete- tai wildcard-oikeutta | PASS | BLOCKED |
| PUBLIC/anon/authenticated/service_role grants, schema usage, default ACL:t ja omistajat | Migraation eksplisiittiset revoket/grantit katselmoitu, RLS-testit sovellusrooleilla | PASS vain testin rajassa | BLOCKED |
| Data API exposed schemas / RPC-saavutettavuus | gh_private ei saa olla exposed; ei PostgREST-konfiguraatiota paikallismoottorissa | BLOCKED | BLOCKED |
| Näkymät, materialisoidut näkymät, muut skeemat/extensionit/publicationit | Ei sovellusnäkymiä näissä kahdessa migraatiossa; live-laajuutta ei tunneta | PASS vain lähdehavainnolle | BLOCKED |
| Generoidut TS-tyypit | 8 public-taulua, public-FK:t, public-RPC; hash/drift-tarkistus läpäisi | PASS | BLOCKED |

Sarakemäärät: audit_logs 9; membership_roles 4; memberships 5; organizations 5; permissions 4; profiles 4; role_permissions 4; roles 4. Summa 39.

### Policyt

**PASS – paikallinen ehdokas:**

- organizations: `organizations_read`, vain aktiivinen jäsen aktiivisessa organisaatiossa.
- profiles: `profiles_read` ja `profiles_update`; vain oma identiteetti, ei anonyymiä Auth-käyttäjää; column-grant sallii vain display_name-päivityksen.
- memberships: `memberships_read`; aktiivisen jäsenen oma jäsenyys tai organization.members_read.
- membership_roles: `membership_roles_read`; vastaava organisaatiorajaus.
- roles/permissions/role_permissions: geneeriset read-only-katalogit varmennetulle ei-anonyymille identiteetille, eivät käyttäjän globaaleja rooleja.
- audit_logs: `audit_read`, vain saman organisaation audit.read.

**DECISION_REQUIRED:** profiles on käyttäjän minimaalinen jaettu identiteetti, ei organisaatiokohtainen HR-taulu. Liiketoimintataulujen erillistä omistajuutta ja näkyvyyttä ei saa johtaa tästä katalogista. **BLOCKED:** ei todennettua SSR-/DAL-kytkentää PR #2:ssa; kirjautuminen ja RLS ovat erillisiä portteja.

### Funktiot ja triggerit

| Objekti | Oikeusmalli ehdokkaassa | Paikallinen | Live |
|---|---|---|---|
| gh_private.active_member(uuid) | SECURITY DEFINER, tyhjä search_path, auth.uid()-sidonta | PASS | BLOCKED |
| gh_private.has_permission(uuid,text) | SECURITY DEFINER, organisaatiokohtainen membership_roles-lookup | PASS | BLOCKED |
| public.gh_has_permission(uuid,text) | SECURITY INVOKER, authenticated EXECUTE | PASS | BLOCKED |
| gh_private.audit_access_change() | SECURITY DEFINER, vain triggerikäyttö, ei asiakkaan EXECUTEa | PASS | BLOCKED |
| gh_private.touch_updated_at() | SECURITY INVOKER, muuttumaton created_at, ei asiakkaan suoraa EXECUTEa | PASS | BLOCKED |
| audit_organizations / audit_memberships / audit_membership_roles | 3 AFTER-triggeriä pääsynhallinnan muutoksille | PASS | BLOCKED |
| touch_updated_at kuudessa päivitettävässä taulussa | 6 BEFORE UPDATE -triggeriä | PASS | BLOCKED |

**DECISION_REQUIRED:** SECURITY DEFINER -funktioiden omistajan ja RLS-ohituksen oletus on hyväksyttävä oikeassa ympäristössä. FORCE RLS:n puuttuminen ei yksin ole havaittu haavoittuvuus: DB-omistaja/BYPASSRLS on tarkoituksella luottamusrajan ulkopuolella. Technical_admin-sovellusrooli ei ole PostgreSQL-superuser. **BLOCKED:** live-omistajat, default privileges ja mahdolliset lisägrantit on tarkistettava; nimiä ei oleteta.

## 4. PR #2:n neljä aiempaa tarkistusvirhettä

**FAIL – nykyinen täysi check.** Toistettu puhtaan `npm ci --ignore-scripts`-asennuksen jälkeen Biome 2.6.12 -konfiguraatiolla, Node 26.15.1, komennolla `npm run check`: exit 1, 4 errors, 1 warning. Lint erikseen läpäisee, koska formatter/assist-ehtojen tarkistus on eri asia.

| ID | Sijainti PR #2:n headissa | Diagnostiikka | Juurisyy / rajattu korjaus | Tila |
|---|---|---|---|---|
| CK-01 | src/lib/auth/authorization.server.ts:6 | assist/source/organizeImports | Re-exportien tyyppi-/arvovientien järjestys ei vastaa Biomen asetusta; järjestä viennit, säilytä server-only-marker ja kommentti | FAIL |
| CK-02 | src/lib/auth/authorization.ts | format | Permission-lista ja interface on pakattu formatterin vastaisesti; pelkkä Biome-muotoilu, ei oikeusmuutoksia | FAIL |
| CK-03 | supabase/tests/rbac/authorization.test.mjs:1 | assist/source/organizeImports | node:test, assert ja valtuutustuonnit väärässä järjestyksessä nykyiseen konfiguraatioon nähden | FAIL |
| CK-04 | supabase/tests/rbac/authorization.test.mjs | format | Välit, objektit ja testifunktiot eivät vastaa formatteria | FAIL |

**PASS – alkuperä selvitetty:** kaikki kolme tiedostoa ovat byte-for-byte samat kuin RLS-headissa `86196eb`. PR #2 lisää muita tiedostoja eikä aiheuta näitä virheitä. Kyse ei ole SQL-virheistä, epäonnistuneista 133 assertionista tai neljästä tietoturvalöydöksestä.

**PASS – selkeä korjauspolku:** erikseen hyväksytyssä korjauksessa aja `npx --no-install biome check --write src/lib/auth/authorization.server.ts src/lib/auth/authorization.ts supabase/tests/rbac/authorization.test.mjs`, tarkista diff ja suorita koko check sekä 12 palvelintestiä uudelleen. Komento ei ole tämän auditoinnin aikana muuttanut repo-tiedostoja. Formatterin ehdotuksia tarkasteltiin vain tilapäisinä kopioina; korjausta ei merkitä toimitetuksi eikä testattua tulosta luvata etukäteen.

Erillinen `src/lib/highlighter.tsx:96` noArrayIndexKey on **FAIL varoituksettomuuden tavoitteelle**, mutta vain varoitus, ei yksi neljästä virheestä. Sen korjaus ei kuulu pyydettyyn katselmointiin.

## 5. Muut PR #2:n katselmointilöydökset

| ID | Tila | Löydös ja vaikutus |
|---|---|---|
| RV-01 | FAIL | Hosted-laatuportti ei kata PR #2:ta: vain Vercel-check/status näkyy. RBAC-workflow suodattaa polut alkuperäiseen migraatioon/RBAC-testeihin eikä PR #2:n uusiin polkuihin; SQL-step ajaa vain alkuperäisen migraation. Vihreä preview ei varmista lisämigraatiota |
| RV-02 | BLOCKED | Uutta migraatiota ei ole testattu projektin oikealla Supabase PostgreSQL -versiolla tai GoTrue/PostgRESTillä. PGlite 19.0:n onnistuminen ei sulje versiokohtaisia eroja pois |
| RV-03 | FAIL | Olemassa oleva `supabase/audit/database-inventory.sql` ei yksin täytä täydellisen liveauditin vaatimusta: rajaa public/gh_privateen, palauttaa ledgerin vain olemassaolona, ei migraatiorivejä, function bodyjä, kaikkia schema/function/default ACL:iä tai exposed-schema-asetusta. Käyttö täydellisen auditin todisteena olisi väärin. Kysely on käyttökelpoinen osainventaario |
| RV-04 | DECISION_REQUIRED | Aikaleimabackfill ei palauta historiaa; se kuvaa migraation aikaa. Arkistointi, liiketoimintaomistajuus, retention ja yleinen idempotency key -sopimus ovat aidosti avoimia. Niitä ei pidä hyväksyä teknisen metatietomigraation mukana |
| RV-05 | PASS | Tenant-rajoja tai grantteja ei laajenneta; timestamp-triggeri on invoker ja alkuperäistä migraatiota ei kirjoiteta uusiksi |
| RV-06 | DECISION_REQUIRED | Generaattori on ehdokasskeemalle rajattu: views/enums eivät ole yleiskattavasti generoituja, one-to-one on kovakoodattu false ja julkisten funktioiden muodot rajatut. Ei väitettä täydestä Supabase CLI -pariteetista; ennen uusia objektityyppejä laajennus/testit tai virallinen generointi eristetystä tietokannasta |
| RV-07 | DECISION_REQUIRED | audit_logs ei ole DB-omistajalta muuttumaton eikä kata kaikkia tietosisältömuutoksia/kieltoja/lukuja; vaadittava kattavuus ja operaattorin attribuutio ratkaistava |

Katselmointipyyntö ei valtuuta yllä olevien koodikorjausten soveltamiseen. Tämä dokumentti-PR ei muuta workflowta, skeemaa tai valtuutusta. Seuraava pienin kooditehtävä on CK-01…04:n muotoilukorjaus; sen jälkeen erillinen CI-kattavuuden korjaus.

## 6. Tässä auditoinnissa toistetut tarkistukset

| Tarkistus | Tila | Rajaus |
|---|---|---|
| npm ci --ignore-scripts | PASS | Lockfile, ei asennusskriptejä |
| npm run db:test | PASS | 133 SQL-väitettä, kaksi migraatiota ja read-only-osainventaario vain muistissa |
| npm run db:types:check | PASS | Ehdokaskatalogi/tyyppitiedosto ja migraatiohashit vastaavat |
| 12 Node-palvelinvaltuutustestiä | PASS | Fake client, ei live-istuntoja |
| npm run lint | PASS | 1 ennestään oleva varoitus |
| npm run check | FAIL | CK-01…04, ei uusia lähdekoodimuutoksia |
| next typegen ja tsc --noEmit | PASS | Tarkastettu head, ei uutta sovelluskoodia |
| npm audit --audit-level=low | PASS | 0 ilmoitettua haavoittuvuutta; ei tuntemattomien haavoittuvuuksien poissulku |
| npm run build | PASS | Paikallinen build, ei SQL-ajoa deployssa |
| Live-Supabase-/SSR-/palautus-E2E | BLOCKED | Yhteys ja ympäristöluokitus puuttuvat |
| Olemassa oleva paikallinen Playwright-smoke | PASS | Ajettu tässä uudelleen: 1920×1080, 768×1024 ja 390×844; 13 linkkiä/navigaatio, teemat, redirectit ja 404 |
| Olemassa oleva paikallinen axe-sarja | PASS | Neljä kokoa × kaksi teemaa = 8 yhdistelmää, 0 rikkomusta; ei täydellinen WCAG-sertifikaatti |

Selainajot tehtiin paikalliselle production-buildille erillisellä Playwright 1.58.2 / axe-core 4.10.3 -ajurilla ja Ubuntu 24 -yhteensopivalla Chromiumilla sandboxin Ubuntu 26 -ympäristössä; repon riippuvuuksia ei muutettu. Tämä on nykyisen datattoman käyttöliittymän regressio, ei live-Supabase-/SSR-E2E. Dokumenttimuutos ei muuta renderöintiä eikä vaadi uutta preview-UI-varmennusta.

## 7. Live-driftin sulkemismenettely

**BLOCKED kunnes pääsy saatavilla.** Hyväksytyllä read-only-polulla:

1. Todenna project ref, organisaatio, ympäristö, UTC-aikaleima ja PostgreSQL-versio ennen skeemalukua. Älä linkitä oletuksella tuotantoon.
2. Inventoi kaikki ei-järjestelmäskeemat ja extensionit, taulut/näkymät/materialisoidut näkymät, sarakkeet/defaultit/generated-ominaisuudet, PK/UK/FK/CHECK/exclusion-rajoitteet, indeksien määrittelyt ja validius.
3. Lue RLS enabled/force, permissive/restrictive, roolit, cmd, USING ja WITH CHECK. Vertaa myös grants, schema usage, funktioiden EXECUTE, default ACL, omistajat ja BYPASSRLS-luottamusroolit. Älä myönnä oikeuksia auditoinnin helpottamiseksi.
4. Tarkista function signatures, proconfig/search_path, SECURITY DEFINER/INVOKER ja **sisällöt** sekä triggerien event/timing/WHEN/enabled-tilat; käsittele sisällöt yksityisessä tarkastuksessa, sillä vanha funktio voi sisältää salaisuuksia. Julkiseen PR:ään vain redaktoitu johtopäätös ja tiedoston/objektin sormenjälki, ei raakaa salaisuutta.
5. Lue olemassa olevan migraatioledgerin rivit tarkistettuasi sen sarakkeet. Vertaa version, nimen ja saatavilla olevan SQL:n osalta lähteeseen sekä tosiasialliseen skeemaan. Älä käytä migration repairia ristiriidan piilottamiseen.
6. Tarkista erikseen exposed schemas, Auth-asetukset ja todelliset käyttäjäroolit REST-polun kautta eristetyssä ympäristössä; pelkät SQL-grantit eivät todista Data API:n kokonaissuojausta.
7. Kirjaa jokaiselle objektille expected/actual, lähde, aikaleima, PASS/FAIL ja vaikutus. Jos näytettä ei saada, säilytä BLOCKED. Vasta tämän jälkeen sovitetaan migraatiosuunnitelma todelliseen lähtötilaan.

Lähteet: PR #2:n yllä yksilöity commit ja repon `supabase/migrations`, `supabase/tests`, `scripts/database-foundation.mjs`, `src/lib/auth`, `src/types/database.generated.ts`, `biome.json` ja `.github/workflows/gh-rbac-foundation-check.yml`; GitHub-check/status-luku ja paikalliset toistetut ajot 26.12.2026 UTC.
