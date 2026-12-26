# EU_AUTH_ENVIRONMENT_HANDOFF_V1

Valmistelusopimus, ei aktivoitu integraatio. Osa [EU-bootstrapia](GH_OS_EU_DATABASE_BOOTSTRAP_V1.md). Tuotantokohteen yksilöinti säilytetään omistajan hyväksyntäpaketissa, ei julkisen repon salaisuuksina tai env-tiedostona.

## Authin vähimmäissopimus

| Kohta | Valmisteltu vaatimus | Käyttöönottotila |
|---|---|---|
| Asiakkaat | Lukitut, katselmoidut @supabase/ssr ja supabase-js; erillinen browser client ja request-scoped server client, ei service-rolea | BLOCKED: SSR-haaraa ei ole julkaistu/hyväksytty tähän |
| Identiteetti | Server `auth.getUser()` ja virheessä suljettu pääsy; ei evästeestä luetun käyttäjäobjektin tai käyttäjän user_metadata-roolin luottamista | Toteutettava/testattava oikeassa Supabase-testissä |
| Autorisointi | Kutsun session client → `requirePermission(client, organizationId, permission)` ennen jokaista dataoperaatiota; DB:n `gh_has_permission` ja RLS viimeinen raja | Apufunktio olemassa; SSR/DAL-kytkentä BLOCKED |
| Organisaatio | Org-parametri on kohde, ei lupa. Jäsenyys ja permission varmennetaan DB:ssä joka operaatiossa. Ei org-id:n tai käyttäjä-id:n luottamista lomakkeelta | SQL/guard-testit olemassa; REST-E2E avoin |
| Kutsut | Vain hyväksytyn operaattorin kutsu; ei julkista signUp-polkuja, anonyymikirjautumista tai selain-adminia | Auth-liveasetukset BLOCKED |
| Aktivointi | Kertakäyttöinen invite token, explicit POST-confirmointi, palvelimella salasanavalidointi ja uudelleenkirjautuminen; kutsu ei automaattisesti myönnä tenant-roolia | Valmisteltu; oikea sähköposti/Auth-testi puuttuu |
| Provisionointi | Profiili, organisaatiojäsenyys ja rooli vain erikseen valtuutetun operaattorin kautta; ei sähköpostidomainista johdettua jäsenyyttä | Omistaja hyväksyy käytännön ja operaattoriattribuution |
| Callback | PKCE-verifieriin sidottu koodinvaihto, vain hyväksytty tyyppi/parametrit; samasta asetetusta originista muodostettu rajattu redirect | Toteutettava/testattava; ei wildcard-/next-/forwarded-host-luottamista |
| Istunnot | Uusittujen/chunkattujen evästeiden välitys sekä requestiin että responseen, private/no-store; secure/sameSite HTTP/HTTPS-mallin mukaan | BLOCKED oikean pinon varmennus |
| Fail closed | Puuttuva config, Auth-/DB-katkos, invalid/expired/revoked/anonymous/suspended käyttäjä tai puuttuva tenant-rooli estää dataoperaation | SQL/guard osittain testattu, liveketju ei |
| Logout | Saman originin POST, paikallisevästeiden poisto ja palvelinperuminen; verkkovirheestä ei ilmoiteta onnistunutta revokaatiota | Valmisteltava, access-tokenien revokaatiota ei luvata testaamatta |

Ei uusia liiketoimintatiloja tai rooleja. Olemassa olevat 7 roolia ja 21 oikeutta säilyvät. Technical_admin ei ole Supabase service_role, DB-owner tai HR/talousrooli.

## Vercel-envien vaihto – kaksivaiheinen suunnitelma

**PASS: suunnitelma laadittu; BLOCKED: ei asetuksia vaihdettu.** Viimeisin projektikohtainen env-lista oli tyhjä; tämä ei poissulje shared-/branch-/buildtime- tai vanhan deploymentin asetuksia. Erillinen shared-listaus estyi aiemmassa auditissa 403:een.

1. Varmenna ennen writeä kohteen nimi/ref/org/alue/PG-versio hallintalukuna ja vertaa omistajan tuotantokarttaan. EU-tuotantokohdetta ei käytetä preview-/kehitystestaukseen.
2. Inventoi turvallisesti envien **nimet, scope, branch, custom-env ja käyttävä release**, ei arvoja dokumenttiin. Ota vanhasta konfiguraatiosta hyväksytty salattu palautusmenetelmä; ei env pull -tiedostoja committiin.
3. Hyväksy ensin erillinen synteettinen ei-tuotantokohde oikealla PostgreSQL/Auth-versiolla ja kulubudjetilla. Jos sellaista ei ole, STOP — älä luo uutta maksullista resurssia tai käytä productionia testiin.
4. Vasta hyväksytyn SSR-toteutuksen muuttujanimet ovat sopimus. Ehdotettu nimistö: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `GH_OS_APP_ORIGIN`, oletuksena suljettu auth-aktivointilippu. Näiden lisääminen ilman toimivaa SSR-versiota ei aktivoi RLS-sovellusta turvallisesti.
5. Käyttäjä syöttää avainarvon itse hyväksytyn ympäristön env-hallintaan tai itse ajamaansa `vercel env add` -komentoon. Ei avainta chatissa, tämän agentin literal-argumenteissa, lähdekoodissa tai PR:ssä. Ei service-role-/secret-avainta NEXT_PUBLIC-muuttujaan.
6. NEXT_PUBLIC-arvot voivat olla leivottuja client-buildiin: hyväksy täsmällinen branch/commit/env ja tee uusi preview-build vain testikohdetta vasten. Tarkista, ettei preview käytä tuotantokohdetta, ja että Auth callback-allowlist on testin täsmällisiin osoitteisiin rajattu.
7. Aja Auth/REST/SSR/RLS-E2E, refresh/invalid/replay/logout/CSRF/redirect-/tenant-testit, HTTPS-evästeet ja välimuistirajat. Pidä Vercel Authentication kaikille julkaisuille. Ei suojauksen poistamista preview-testin helpottamiseksi.
8. Vasta tietokantamigraation erillisen hyväksynnän ja onnistuneen varmennuksen jälkeen voidaan pyytää **erillinen lupa tuotanto-envien vaihdolle ja sovelluksen tuotantojulkaisulle**. Tässä työssä sitä lupaa ei ole.
9. Vaihdon palautus: palauta vain hyväksytty yhteensopiva sovellus/env-versio, älä ohjaa uutta dataa vanhaan tietokantaan sokkona. Sovita julkaisu, DB-skeema, identiteetit ja kirjoitusdeltat; vanha projekti tai data ei poistu automaattisesti. Uloskirjautuneet/poistetut käyttäjät eivät saa saada pääsyä rollbackissa.

## Authin hyväksyntäportit

**BLOCKED:** aidon eristetyn Supabasen getUser/getClaims/JWT-, invite-mail-, signup-disabled-, anonymous-disabled-, refresh rotation-, chunking-, PKCE-, REST-RPC-, RLS- ja session-revokaatiotestit. Paikallinen protokollafixtuuri ei korvaa näitä. Julkinen publishable key ei todista Auth-asetuksia tai admin-oikeuksia.

**DECISION_REQUIRED:** kutsujen lähettäjän prosessi, jäsen-/profiiliprovisionointi, roolimyönnön tarkastus, DPA/retentio, lokien minimointi ja operaattorin tunnistaminen. Ei todellisia kutsuja tai testikäyttäjiä tuotantoon tässä valmistelussa.

Lähteet: [Supabasen Next.js SSR-ohje](https://supabase.com/docs/guides/getting-started/tutorials/with-nextjs), [Authin yleiset asetukset](https://supabase.com/docs/guides/auth/general-configuration), repon olemassa oleva `authorization.server.ts`/`authorization.ts` sekä [MIGRATION_READINESS_V1](MIGRATION_READINESS_V1.md). Kirjastoversiot/tyypit on tarkistettava lopullisessa SSR-PR:ssä, ei kopioida tutkimatta esimerkkikoodia tähän bootstrapiin.
