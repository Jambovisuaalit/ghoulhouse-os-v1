# WORKSPACE_ORGANIZATION_CONTEXT_V1

## Toimitus ja rajaus

Ensimmäinen yhteisten ERP-toimintojen toteutus yhdistetyn `feat/unified-release-candidate-v1`-haaran commitin `7c25621868e8942bb12a96d18ca764fb05b902fd` päälle. Toteutus erillisessä `feat/workspace-organization-context-v1`-haarassa, ei main-mergeä tai tuotantoon promootiota.

Tämä on ensimmäinen vaihe käyttäjän hyväksymästä etenemisestä: työtilan identiteetti ja organisaatiokonteksti ennen prospektin käsittelyä. Lähtöhaarassa ei ollut Supabase-asiakkaita, /auth-sivuja tai session-proxyä. Olemassa oleva framework-independent `requirePermission` ja RLS-migraatiot säilytetään. Aiemmin keskeytetty paikallinen SSR-ehdokas otettiin testattavaksi ja kytkettiin uuden työtilan perustaksi; sitä ei väitetä aiemmin julkaistuksi tai hyväksytyksi.

**Ei toteutettu tässä vaiheessa:** prospektin/asiakkaan/tarjouksen CRUD, liiketoimintatiedon globaali haku, komentovalikko, ilmoitukset, pikaluonti, taulukkonäkymät, tallennetut näkymät tai vienti. Niille ei lisätä näennäisiä painikkeita. Nykyinen moduulihaku pysyy vain esikatselun moduulihakuna.

## Todelliset käyttäjäpolut

1. `/auth/login`: kutsuttu, sähköpostivahvistettu ja ei-anonyymi käyttäjä kirjautuu salasanalla. Palvelin käyttää `getUser()`-varmennusta sekä password-AMR-claimia, ei vain evästeen käyttäjäobjektia. Onnistuminen ohjaa `/workspace`-sivulle.
2. `/workspace`: SDK:n PostgREST-pyyntö lukee vain varmennetun subjectin `active`-jäsenyydet, joiden organizations-joinin `active=true`. Myös RLS on pidettävä käytössä. Management-roolin mahdollinen oikeus jäsenluetteloon ei laajenna valitsinta muihin ihmisiin: profile_id suodatetaan aina varmennetuksi käyttäjäksi.
3. Organisaation valinta POST `/workspace/organization`: sama origin, rajattu lomake, UUID-validointi, tuore jäsenyysluku ja valitun tunnisteen esiintyminen omassa listassa ennen HttpOnly/SameSite=Lax/HTTPS Secure -evästeen tallennusta. Valinta palauttaa työtilan aloitukseen. Eväste ei myönnä käyttöoikeuksia.
4. Aiempi valinta varmennetaan jokaisella työtilapyynnöllä. Vieras, vanhentunut tai keskeytetty jäsenyys ei ole valittu aktiivinen organisaatio; ei automaattista valintaa listan ensimmäiseen riviin. Tyhjä jäsenlista on eri tila kuin tietopalveluvirhe.
5. `/workspace/profile`: vain oma minimaalinen profiles-rivi. Käyttäjä voi muuttaa näyttönimen (1–120 merkkiä, reunavälit poistetaan) tietokantaan SDK:n kautta. ID määräytyy varmennetusta identiteetistä, ei lomakkeesta. Ei automaattista profiilin luomista puuttuvan profiilin tilalle. Oma näyttönimi ei ole HR-tieto eikä muuta rooleja.
6. Profiilin tallennus hyväksytään vain, kun palvelimen palauttama rivi vastaa omaa subjectia ja tallennettua arvoa. Puuttuva/tyhjä write-response tai tietokantavirhe ei tuota tallennuksen onnistumisohjausta. Virhesivuilla on selkokielinen viesti ja paluulinkki uudelleenyritystä varten.
7. Käyttäjävalikon todelliset linkit: oma profiili, asetukset ja POST-uloskirjautuminen. `/workspace/settings` käyttää jo olemassa olevaa toimivaa teemanvaihtoa; kyseessä on selaimen asetus, ei tilikohtainen tallennettu näkymä.
8. Murupolku näyttää Työtila / Oma profiili tai Asetukset. Lataustila kertoo tietojen varmennuksesta. Virhe ei esitä tekaistua organisaatiolistaa tai selaimen localStorage-asiakasdataa.
9. Uloskirjautuminen peruu nykyisen Supabase-istunnon refresh-tokenin (`scope: local`) ja poistaa auth- sekä organisaatiovalinnan evästeet. Verkkovirheessä paikallinen istunto poistetaan, mutta palvelinrevokaation onnistumista ei luvata.

Valitsin listaa sivutettuja 100 rivin eriä enintään 1000 jäsenyyden tekniseen turvarajaan saakka. Jos täydellistä luetteloa ei saada rajan sisällä, haku epäonnistuu suljetusti; rajaa ei esitetä organisaation liiketoimintarajoitteena tai hiljaisesti katkaista listaa.

## Auth- ja istuntoperusta

- Lukitut lisäykset `@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.121.0, `server-only` 0.0.1 sekä testiajurit. npm päivitti lockfilen; olemassa olevien pakettien lukitut versiot tarkistetaan erikseen.
- Pyyntökohtaiset server-asiakkaat, erillinen browser-asiakas. Ei service-rolea, admin-kutsujen lähettämistä tai asiakkaan luottamista autorisointipäätöksissä.
- `src/proxy.ts` suojaa vain `/workspace/*`- ja `/auth/*`-reitit. `/foundation` on dataton esikatselu, ei kirjautuneen organisaation työtila, eikä se tee liiketoimintadatan kyselyitä.
- Session refresh välittää päivitetyt/chunkatut evästeet sekä requestiin että responseen. Auth/työtilavastaukset ovat private/no-store ja referrer-policy strict-origin. Sivurenderöinnin asiakas ei hiljaisesti hukkaa odottamatonta evästekirjoitusta; sen tapahtuessa pääsy evätään.
- Signup ja anonyymit tilit on estettävä Auth-palvelimelta. Runtime tarkistaa `/auth/v1/settings`-vastauksesta `disable_signup=true` ja `external.anonymous_users=false`. Puuttuva kenttä on yhteensopivuuseste, ei oletettu turvallinen arvo.
- Ei julkista signup-reittiä. Kutsut tehdään erillisessä hyväksytyssä ylläpitoprosessissa. Sovelluksen `/auth/invite` GET ei kuluta kutsua; käyttäjän POST vahvistaa vain invite-tyypin. Token-linkin tulee käyttää hashia ja olla täsmälliseen hyväksyttyyn origin-osoitteeseen rajattu. Kutsuistunto saa asettaa salasanan mutta ei pääse työtilaan ennen salasanakirjautumista.
- Callback hyväksyy vain yhden PKCE-code-parametrin ja käyttää SDK:n evästeeseen sidottua verifieriä. Paluuosoite on palvelimen asetuksista kiinteään sisäiseen polkuun; ei next-/forwarded-host-/implicit-token-reittiä. Virhecallback-GET ei kirjaa ulos olemassa olevaa istuntoa.
- POSTit vaativat täsmällisen Originin, URL-encoded-sisällön, enintään 16 KiB:n palvelinluvun ja uniikit form-avaimet. Ei raakavirheitä tai kirjautumistietojen lokitusta sovelluksen käsittelijöissä.
- Supabase SSR:n browser/server-yhteiskäytössä auth-evästeet eivät ole HttpOnly. Organisaatiovalinta on HttpOnly, mutta sekään ei korvaa jäsenyys-/RLS-tarkistusta tai XSS-suojausta. Access-tokenin välitöntä yleistä revokaatiota ei luvata fixture-testin perusteella.
- Olemassa ollut yleinen Server Action -evästeluku poistettiin käyttämättömänä; kirjoitus rajattiin preference-rekisterin tunnettuihin nimiin/arvoihin. Se ei saa muokata auth- tai organisaatioevästeitä. server-only-merkki on nyt eksplisiittinen riippuvuus, joten sen aiempi tarpeeton lint-poikkeus poistettiin.

## Konfiguraatio – ei asetettu tässä työssä

Muuttujanimet lopulliselle erikseen hyväksytylle ei-tuotantokohteelle: `GH_OS_AUTH_ENABLED=true`, `GH_OS_APP_ORIGIN`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Oletus ilman activation-lippua ja asetuksia estää /workspace-pääsyn ja näyttää kirjautumispalvelun käyttökatkon, ei demotiliä. NEXT_PUBLIC-arvot ovat buildtime-konfiguraatiota; muutos vaatii uuden buildin. Legacy anon-JWT:tä ei hyväksytä tämän ehdokkaan public config -validoinnissa.

Tuotantoprojektin URL:ää/avaimia ei käytetty, tuotantoenv-muuttujia ei kirjoitettu, Vercel Authenticationia ei muutettu. Tarvittavat arvoasetukset syöttää käyttäjä itse myöhemmin hyväksytyn ympäristön hallintaan; niitä ei toimiteta chattiin tai PR:ään.

## Eristetty testaus ja sen rajat

`npm run test:auth` käyttää varsinaista Supabase SDK:ta, Next Route Handlereita ja satunnaiseen loopback-porttiin käynnistettyä Auth/PostgREST-protokollafixtuuria. Kaikki identiteetit, tunnukset ja allekirjoitusmateriaali generoidaan ajonaikaisesti muistiin. Fixture ei ole deployattava auth-ohitus eikä oikea Supabase/GoTrue/PostgREST-tietokanta. Se pitää profiilin muutoksen testipalvelimen muistissa, ei selaimen demotilassa.

`npm run test:e2e:workspace` käynnistää saman eristetyn fixtuurin, generoi vain testiprosessin envit, tekee production-buildin ja ajaa oikeaa Next-palvelinta vasten Playwrightin. Oikea tuotantokytkentä ei ole mahdollinen tässä ajurissa. Se ajaa erikseen activation-lippu pois päältä -testin. Palvelimet suljetaan finally-lohkossa. Tracet/kuvakaappaukset ovat oletuksena pois, testitulokset gitignorettuja; testien yksityisiä tunnuksia ei commitoida.

Testatut käyttäytymiset: salasana-/kutsu-/PKCE-/refresh-/logout-perusta, vieras/CSRF/invalid-session, aktiivinen jäsenlista, vieraan tai keskeytetyn organisaation hylkäys, tamperoitu valintaevaste, organisaationvaihto ja reload, oma profiilinimipäivitys ja sen pysyminen palvelimella, väärän subjectin/hylätyn datavastauksen esto, puuttuva profiili ja kirjoituksen tyhjä tulos, katkos ja uudelleenyritys, murupolku ja asetukset. Axe/overflow-testit kattavat loginin ja työtilan kolme näkymää eri koissa/teemoissa; eivät ole täydellinen WCAG-auditointi.

## Lähtöhaaran tunnetut estot (ei korjattu tämän tehtävän nimissä)

1. `supabase/migrations` on nimetty versioihin 20261226021432 ja 20261226021439, mutta `migration-manifest.json` viittaa yhä vanhoihin nimiin. `npm run db:test` pysähtyy manifestin järjestysristiriitaan jo ennen migraatiota. Tämä on toistettu, ei kiertoa tai ledger-repairia.
2. `src/types/database.production.generated.ts` on lähtöcommitissa formatterin vastainen. Sen sisältö on tässä muuttumaton; Biomen virhe toistettiin suoraan lähtöcommitin sisällöllä. Koko repon `check` ei siksi ole vihreä, vaikka uuden toiminnon rajattu check ja lint/tyypitys/build läpäisisivät.
3. Oikean Supabase/Auth/PostgREST-ketjun, session revokaation, production-SQL-version ja RLS:n sovelluspääsyn hyväksymistesti on edelleen avoin. Olemassa olevat SQL-RLS-/hardening-fixtuurit ja nyt lisätyt HTTP-fixtuurit eivät yhdessä ole todiste toimivasta live-ketjusta.

Mitään migraatiota, manifestia tai generated-tyyppitiedostoa ei muuteta tämän toiminnallisen PR:n mukana. Tuotannon perusrajat ja tulevien prospektitaulujen säännöt eivät saa perustua selainvalintaan: dataoperaation on aina revalidioitava identiteetti, organisaatio, permission-RPC ja RLS käyttäjän omalla session clientilla.

## Valmistumisen rajat ja seuraava tehtävä

GO ensimmäisen identiteetti-/organisaatiotyötilan koodikatselmointiin, kun tämän PR:n paikalliset testit on varmennettu. NO-GO tuotantoon tai kaikkien yhteisten ERP-toimintojen valmistumisväitteeksi.

Prospektin luonti/listaus/muokkaus, globaalin haun asiakas-/yritys-/projekti-/tehtäväkohteet, ilmoituskeskuksen tapahtumat, quick create, tallennetut näkymät ja vienti jäävät erillisiksi seuraaviksi toteutuksiksi. Niitä ei voi turvallisesti julkaista ennen puuttuvan identity/DAL-ketjun hyväksymistä. Prospektin tietosisältö, pakollisuus ja elinkaari dokumentoidaan ennen liiketoimintamigraatiota, eikä käyttöoikeuksia, sopimusvaiheita, hinnastoja tai säilytysaikoja arvata.

Seuraava pienin tehtävä: yhdistetyn pohjan manifestin ja type-formatin korjauksen hyväksyntä erikseen sekä tämä org-/session-konteksti oikeaan eristettyyn Supabaseen hyväksytyn read-only-/testipolun kautta. Sen jälkeen ensimmäinen prospektin tallennuspolku voi käyttää tätä kontekstia ilman rinnakkaista organisaatiovalintaa tai valtuutusmallia.


## Tämän PR:n todennettu testinäyttö

- `npm run test:auth`: **24/24** integraatiotestiä läpäisi lopullisella palvelinlogiikalla.
- `npm run test:e2e:workspace`: **13/13** aktivoidussa paikallisessa ympäristössä + **1/1** activation-lippu pois päältä. Oikea production-build ja oikeat lomake-/cookie-/redirect-pyynnöt, mutta eristetty protokollafixtuuri.
- Axe: loginin neljä kokoa ja kaksi teemaa (8 yhdistelmää) sekä workspace/profile/settings kolmessa koossa ja kahdessa teemassa (18 yhdistelmää): **26 tarkistusyhdistelmää, 0 rikkomusta**, ei havaittua vaakaylivuotoa.
- Lint, uuden toiminnon rajattu Biome-check (42 tiedostoa), next typegen, tsc ja production-build läpäisivät Node 26.15.1:llä.
- npm audit: **0 ilmoitettua haavoittuvuutta**; olemassa olevien lockattujen pakettien versiot eivät muuttuneet.
- Koko repon check: **FAIL** vain muuttumattoman `database.production.generated.ts`-tiedoston formatterivirheeseen; yksi aiempi highlighter-varoitus. Lähtöcommitin sama virhe vahvistettiin. `db:test`: **FAIL** muuttumattomaan lähtöhaaran migraatiomanifestin nimiristiriitaan. Näitä ei esitetä vihreänä.
- Olemassa olevat framework-independent RBAC-testit: **12/12**. Ei uutta SQL-migraatiota eikä live-RLS-/Auth-/palautushyväksyntää.

Fixtuurin ensimmäinen liian tiukka kertakäyttöinen refresh-malli tuotti rinnakkaisessa SSR/prefetch-ajossa väärän uloskirjautumistilanteen. Fixtureen lisättiin lyhyt 10 sekunnin reuse-toleranssi, joka vastaa Supabasen dokumentoitua SSR-poikkeusta; sovelluksen oikeuksia tai session-varmennusta ei löysennetty. Fixture ei tämän jälkeenkään ole täydellinen GoTrue-implementaatio. [Supabase sessions](https://supabase.com/docs/guides/auth/sessions) kuvaa oletusarvoisen reuse-ikkunan ja aktiivisen parent-tokenin palautuksen; oikean projektin asetuksia ei tässä muutettu.

`/auth/login` on nyt oikea kirjautumissivu, joten vanha foundation-smoke-testi, joka vaati auth-polkujen ohjausta esittelyyn, päivitettiin testaamaan todellinen kirjautumissivu ja sen nimetyt kentät. Muut foundationin navigaatio-/fokus-/haku-/teema-/redirect-/404-tarkistukset säilyivät.

Hosted CI:n ja julkaistun previewn tarkka head/tulos kirjataan PR-kuvaukseen vasta niiden lukemisen jälkeen. Ilman erikseen hyväksytyn testiympäristön asetuksia preview saa näyttää vain suljetun kirjautumistilan; paikallinen kirjautuneen käyttäjän E2E ei ole väite siitä, että previewssa olisi toimiva Supabase-kytkentä.

## Muutetut ja lisätyt tiedostot

- `.gitignore`
- `docs/frontend/WORKSPACE_ORGANIZATION_CONTEXT_V1.md`
- `next.config.mjs`
- `package-lock.json`
- `package.json`
- `playwright.auth.config.ts`
- `scripts/auth-e2e.ts`
- `scripts/foundation-browser-qa.cjs`
- `src/app/auth/activate/page.tsx`
- `src/app/auth/callback/route.ts`
- `src/app/auth/confirm/route.ts`
- `src/app/auth/invite/page.tsx`
- `src/app/auth/layout.tsx`
- `src/app/auth/login/page.tsx`
- `src/app/auth/logout/route.ts`
- `src/app/auth/password/route.ts`
- `src/app/auth/sign-in/route.ts`
- `src/app/auth/submit.tsx`
- `src/app/foundation/page.tsx`
- `src/app/workspace/context-view.tsx`
- `src/app/workspace/layout.tsx`
- `src/app/workspace/loading.tsx`
- `src/app/workspace/organization/route.ts`
- `src/app/workspace/page.tsx`
- `src/app/workspace/profile/page.tsx`
- `src/app/workspace/profile/save/route.ts`
- `src/app/workspace/settings/page.tsx`
- `src/lib/auth/authorization.server.ts`
- `src/lib/auth/forms.ts`
- `src/lib/auth/http.ts`
- `src/lib/auth/mutation.ts`
- `src/lib/auth/session.ts`
- `src/lib/supabase/client.ts`
- `src/lib/supabase/config.ts`
- `src/lib/supabase/core.ts`
- `src/lib/supabase/server.ts`
- `src/lib/workspace/context.ts`
- `src/lib/workspace/mutation.ts`
- `src/lib/workspace/server.ts`
- `src/proxy.ts`
- `src/server/server-actions.ts`
- `tests/auth/auth.spec.ts`
- `tests/auth/fixture.ts`
- `tests/auth/integration.test.ts`
- `tests/auth/workspace.spec.ts`
- `tests/auth/workspace.test.ts`
