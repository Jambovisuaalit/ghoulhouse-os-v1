> **Historiallinen reittisopimus:** GH_OS_AUTH_PASSWORD_REAUTHENTICATION_V1 muuttaa alla kuvattua aktivointia ja callbackia. Nykyinen toteutussopimus on [GH_OS_AUTH_PASSWORD_REAUTHENTICATION_V1.md](GH_OS_AUTH_PASSWORD_REAUTHENTICATION_V1.md): token ja salasana samassa invite-POSTissa, ei token-only-confirm-/PKCE-aktivointi-istuntoa, normaali salasananvaihto erillisellä nykyisen salasanan varmennuksella. Alla olevat vanhat testimäärät eivät ole uuden version hyväksyntänäyttöä.

# AUTH_ROUTE_CONTRACT_V1

Jatko PR #9:n commitille `65d6edff5e00b91b99bc2eb099f9b9f28d326136`, erillisessä `feat/auth-route-contract-v1`-haarassa. Toteuttaa käyttäjän 26.12.2026 antaman auth-reittisopimuksen. Ei main-mergeä, tuotantokytkentää, live-Auth-konfiguraatiota tai tuotantomigraatiota.

## Reitit

| Reitti | Toiminta / palvelinraja |
|---|---|
| `/login` | Kanoninen sähköposti/salasana-kirjautuminen, geneeriset virheet, palautuslinkki. `/auth/login` on yhteensopivuusredirect, ei rinnakkainen kirjautumismalli |
| `/auth/invite` | Kutsun esikatselu ja hyväksynnän POST; token ei kulu GETissä. Vahvistuksen jälkeen `?activate=true` näyttää saman reitin alla palvelimella varmennetun salasanan asetuksen. Vanha `/auth/activate` ohjaa tähän |
| `/auth/forgot-password` | Palautuspyynnön lomake ja geneerinen lähetystilan kuittaus. POST-apureitti `/auth/recover` |
| `/auth/reset-password` | Recovery-sähköpostin token_hash + type=recovery -linkistä salasanan määrittely. GET vain näyttää lomakkeen; POST-apureitti `/auth/reset-password/complete` validoi salasanan ja tokenin |
| `/auth/pending` | Kirjautunut, kutsuttu, password-AMR-varmennettu käyttäjä ilman aktiivista jäsenyyttä. Vain tilaviesti, jäsenyyden uudelleentarkistus ja uloskirjautuminen. Ei omatoimista hyväksyntää |
| `/auth/select-organization` | Vain omat aktiiviset jäsenyydet aktiivisissa organisaatioissa. Valinnan POST lukee jäsenyyden uudelleen. Ei aktiivisia → pending |
| `/403` | Selkokielinen geneerinen kielto; todellinen HTTP 403, private/no-store |
| `/404` | Geneerinen puuttuva/ei näytettävä kohde; todellinen HTTP 404, private/no-store. Ei kerro vieraan organisaation tietueen olemassaoloa |

`/workspace/*` on organisaation työtila. Proxy ja palvelinrenderöinnin `workspaceContext()` tarkistavat identiteetin ja aktiivisen valinnan. Ilman jäsenyyttä → pending, ilman kelvollista valintaa → select-organization; vieras/tamperoitu/suspended valinta ei anna pääsyä. POST-käsittelijät revalidioivat kontekstin erikseen, eivät luota vain proxyyn tai layoutiin. Organisaatiovalinnan POST on tarkoituksellinen poikkeus jo tehdyn valinnan vaatimukseen, mutta ei jäsenyystarkistukseen.

Oma profiili ja asetukset eivät ole enää työtilareitteinä saavutettavissa jäsenyyttä vailla olevalle käyttäjälle. Aiempi PR #9 salli tämän, joten testien odotukset muutettiin käyttäjän uuden sopimuksen mukaisiksi. Pelkkä `ownProfile`-alemman tason tietofunktio ei yksin ole reittivaltuutus: kaikki nykyiset reittikutsut tulevat varmennetun kontekstin kautta ja DB:n self-profile RLS jää viimeiseksi rajaksi.

Tässä ei ole uusia liiketoimintaoperaatioita. Tulevan myynti-/talous-/HR-toiminnon on tehtävä lisäksi `requirePermission`-tarkistus käyttäjän omalla session-asiakkaalla ja RLS:llä. Jäsenyys tai organisaatioeväste ei myönnä näitä oikeuksia.

## Palautuspyynnön tietosuoja

- `resetPasswordForEmail` on ainoa käytetty lähetyskutsu; ei signUp-, magic-link-create-user- tai admin-polkuja.
- Vastaus on sama redirect + geneerinen viesti olemassa olevalle, puuttuvalle ja virheelliselle osoitteelle, providerin virheelle ja rajoitetulle lähetykselle. Ei sähköpostin tai provider-virheen kaikumista vastaukseen. Yhtäläistä suoritusaikaa ei väitetä: julkisen Auth-palvelun ja sovelluksen rate limit / anti-abuse -käyttäytyminen pitää hyväksymistestata oikeassa ympäristössä.
- Valmiiksi puuttuva/virheellinen sovelluskonfiguraatio palauttaa 503 eikä teeskenneltyä toimivaa lähetyspalvelua.
- Tarkka redirect muodostetaan vain `GH_OS_APP_ORIGIN`-asetuksesta polkuun `/auth/reset-password`; lomakkeen next/host-arvoja ei käytetä. Palautuspyyntö ei aseta uutta session-evästettä tai kirjaa nykyistä käyttäjää sisään.
- Samat POST-rajoitukset kuin pohjassa: täsmällinen Origin, urlencoded, 16 KiB:n stream-raja ja duplikaattiavainten hylkäys. Providerin rate limitit pidetään käytössä; ei muistirajoitinta globaaliksi suojaksi väitettynä.

## Palautuslinkin ja uuden salasanan turvallisuus

1. Hyväksytyn erillisen Supabase-testiympäristön Reset password -sähköpostipohjan tulee osoittaa suoraan:
   `{{ .SiteURL }}/auth/reset-password?token_hash={{ .TokenHash }}&type=recovery`.
   SiteURL ja redirect-allowlist ovat ympäristökohtaiset ja täsmälliset. Tätä pohjaa ei asetettu live-projektiin tässä työssä. Oletusarvoista fragmentissa palautuvaa implicit-istuntoa tai recovery-PKCE-callbackia ei tueta tässä polussa.
2. GET tarkistaa vain syötteen muodon ja tyypin; se ei varmista tokenin voimassaoloa eikä kuluta sitä. Varsinainen voimassaolo/tyyppi/kertakäyttöisyys tarkistetaan Supabasen `verifyOtp({ type: 'recovery', token_hash })`-kutsulla POSTissa. Vanhentunut, puuttuva, käytetty tai invite-tyyppinen token hylätään samalla geneerisellä virheellä.
3. Password/confirm validoidaan ennen tokenin kuluttamista (12–128 merkkiä, täsmäys). Tavallinen käyttäjän session-eväste **ei korvaa** recovery-tokenia.
4. Koodinvaihtoon luodaan eristetty pyyntökohtainen server-client, jonka alussa tyhjä cookie store elää vain palvelimen muistissa. Selaimen vanhaa istuntoa ei käytetä siihen eikä recovery-istuntoa palauteta selaimeen. `getUser` varmentaa palautetun kutsutun, ei-anonyymin identiteetin.
5. Salasanan päivitys tehdään vasta varmennetulla recovery-istunnolla. Sen jälkeen `signOut({scope:'global'})` pyytää refresh-istuntojen perumisen. Vain molempien kutsujen onnistuminen tuottaa onnistumisviestin ja ohjauksen `/login?status=reset`. Jos päivitys onnistui mutta peruminen epäonnistui, käyttäjälle ei väitetä täyttä onnistumista; uusi kirjautuminen/palautus voi olla tarpeen. Vaiheet eivät muodosta atomista DB-transaktiota.
6. Selaimen nykyiset auth-/organisaatioevästeet poistetaan lopullisessa reset-POST-vastauksessa. Uusi sisäänkirjautuminen salasanalla ja jäsenyyden tarkistus vaaditaan ennen työtilaa. Olemassa olevan access-tokenin välitöntä revokaatiota ei luvata ilman oikean Auth-projektin hyväksymistestiä.

Tokenit kulkevat linkin queryssä ja lomakkeen piilokentässä; ne ovat sensitiivisiä. Private/no-store + strict-origin-Referrer-Policy säilyvät, mutta eivät yksin poista URL:ää kaikista infrastruktuuri-/sähköpostilokeista tai selaushistoriasta. Lokien redaktointi, retention ja viestipohjan toimitus on hyväksyttävä ennen käyttöönottoa. Ei tokenien/avainten lokitusta sovelluksen käsittelijöissä tai commiteissa.

## Ei julkista rekisteröitymistä

Signup-reittiä ei toteuteta. Auth-palvelun `disable_signup=true` ja `external.anonymous_users=false` ovat jo pohjan runtime-vaatimuksia; tuntematon tai väärä asetus sulkee tunnistetut polut. Tämä ei ole väite live-projektin nykyasetuksista. Palautus ei luo organisaatiojäsenyyttä tai hyväksy suspended-jäsentä. Pending-sivun uudelleenyritys lukee tilanteen palvelimelta uudelleen.

## Testit ja käyttöönottoportit

- Varsinainen Supabase SDK + Next Route Handlers + production-build, vain satunnaiseen loopback-porttiin käynnistetty Auth/PostgREST-protokollafixtuuri. Ei oikeita käyttäjiä, sähköposteja tai remote-tietokantaa.
- Pohjan 24 integraatiotestiä säilytetään reittisopimukseen sovitettuina; lisäksi recovery-pyynnön geneerinen vastaus, kiinteä redirect, palautuksen kertakäyttöisyys/tyyppi, ei session-cookiea selaimeen, CSRF ja salasanan validointi ennen kulutusta.
- Playwright: kanoninen /login ja vanhan osoitteen redirect, invite+salasana samassa sovitussa reitissä, forgot/reset/replay/invalid-token, pending-esto kaikilla workspace-GETeillä ja profiili-POSTilla, jäsenyyden uudelleentarkistus, todelliset 403/404-koodit. Aiemmat organisaatiovaihto-, profiili-, logout- ja refresh-testit mukautetaan uuteen valintareittiin.
- Uusien forgot/reset/403/404-sivujen axe- ja reflow-tarkistus mobiili/desktop-koossa; pohjan login/workspace-teema-/saavutettavuussarja säilyy.

Oikean Supabase/GoTrue/PostgRESTin sähköpostin toimitus, tokenien vanheneminen ja linkkiskannerit, throttlaus, session globaali peruminen, HTTPS-evästeet ja RLS-ketju tarvitsevat erikseen hyväksytyn testiympäristön. Protokollafixtuuri ei ole todiste niistä. Tuotannon Vercel-envit, Auth-asetukset ja Vercel Authentication säilyvät muuttumattomina.

Perityt repon `database.production.generated.ts`-formatterivirhe ja migraatiomanifestin nimiristiriita ovat yhä lähtöhaaran estoja. Niitä ei ohiteta tai merkitä korjatuiksi tällä auth-reitti-PR:llä. Hosted-checkien olemassaolo ei yksin todista uuden E2E-sarjan ajoa.

## Muuttuneet tiedostoryhmät ja päätös

`src/app/login`, uudet `src/app/auth/{forgot-password,recover,reset-password,pending,select-organization}`-reitit ja nykyisten auth-reittien linkit/redirectit; `src/app/{403,404}` ja status-response-apuri; `src/proxy.ts`, `src/lib/workspace/{server,mutation}.ts`, työtilan sivut/organisaatiovalinta ja olemassa olevien testien reittiodotukset. Ei uusia riippuvuuksia tai SQL-muutoksia.

GO reittisopimuksen koodikatselmointiin vasta testinäytön perusteella. NO-GO tuotantoon ennen aidon Auth-/email-/RLS-ketjun, pohjan release-porttien ja erillisen käyttöönottoluvan varmennusta. Viimeinen PR-head ja selaimessa varmennetut preview-tilat kirjataan PR-kuvaukseen; dokumentti ei ennakolta väitä kirjautuneen previewn olevan käytettävissä.

## Lähteet

- https://supabase.com/docs/guides/auth/auth-email-templates (TokenHash, SiteURL, recovery ja linkkiskannerit).
- https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail (SDK:n resetPasswordForEmail ja redirectTo).
- Asennetun @supabase/auth-js 2.121.0 -riippuvuusketjun tyypit ja Next.js 16.5.3:n proxy-/route-config-ohjeet.


## Tässä toimituksessa todennettu näyttö

- Paikallinen `test:auth`: **27/27** SDK/Next-handler-integraatiotestiä läpäisi.
- `test:e2e:workspace`: production-build läpäisi; **19/19** aktivoidussa fixtuuriympäristössä + **1/1** config-disabled-testissä. Ei live-Supabasea tai oikeita sähköpostilähetyksiä.
- Uusien forgot/reset/403/404-sivujen mobiili-/desktop-axe: 8 yhdistelmää, 0 rikkomusta. Pohjan login-/workspace-sarja: 26 yhdistelmää, 0 rikkomusta. Yhteensä **34 tarkistusyhdistelmää**, ei vaakaylivuotoa testatuissa tiloissa; ei täydellinen WCAG-hyväksyntä.
- Lint, muuttuneen reitti-/Auth-/workspace-koodin rajattu Biome-check (49 tiedostoa), next typegen, tsc ja build läpäisivät Node 26.15.1:llä.
- npm audit --audit-level=low: **0 ilmoitettua haavoittuvuutta**. Ei uusia paketteja tai lockfile-muutosta.
- Lähtöhaaran täysi check-/migraatiomanifesti-estot ovat edelleen voimassa muuttumattomissa tiedostoissa; uuden reittisopimuksen testit eivät todista niitä korjatuiksi.

Vanhojen testien reittiodotukset päivitettiin sopimuksen mukaisiksi, ei ohitettu: login johtaa valintaan/pendingiin eikä suoraan työtilaan, aktiivinen organisaatio vaaditaan profiilin POSTissa ja jäsenyyttä vailla oleva käyttäjä ei enää saa työtilan profiilinäkymää. Fixtureen lisättiin recovery-tyypin kertakäyttöinen palautustoken; invite-token ei kelpaa sen tilalle. Oikean palvelun token-vanheneminen ja throttlaus jäävät edelleen käyttöönottotestiksi.

## Muutetut/lisätyt tiedostot

- `docs/frontend/AUTH_ROUTE_CONTRACT_V1.md`
- `next.config.mjs`
- `playwright.auth.config.ts`
- `scripts/auth-e2e.ts`
- `scripts/foundation-browser-qa.cjs`
- `src/app/403/route.ts`
- `src/app/404/route.ts`
- `src/app/auth/activate/page.tsx`
- `src/app/auth/callback/route.ts`
- `src/app/auth/confirm/route.ts`
- `src/app/auth/forgot-password/page.tsx`
- `src/app/auth/invite/page.tsx`
- `src/app/auth/login/page.tsx`
- `src/app/auth/logout/route.ts`
- `src/app/auth/password/route.ts`
- `src/app/auth/pending/page.tsx`
- `src/app/auth/recover/route.ts`
- `src/app/auth/reset-password/complete/route.ts`
- `src/app/auth/reset-password/page.tsx`
- `src/app/auth/select-organization/page.tsx`
- `src/app/auth/sign-in/route.ts`
- `src/app/foundation/page.tsx`
- `src/app/login/layout.tsx`
- `src/app/login/page.tsx`
- `src/app/workspace/context-view.tsx`
- `src/app/workspace/layout.tsx`
- `src/app/workspace/organization/route.ts`
- `src/app/workspace/page.tsx`
- `src/lib/auth/mutation.ts`
- `src/lib/auth/status-response.ts`
- `src/lib/workspace/mutation.ts`
- `src/lib/workspace/server.ts`
- `src/proxy.ts`
- `tests/auth/auth.spec.ts`
- `tests/auth/contract.spec.ts`
- `tests/auth/fixture.ts`
- `tests/auth/integration.test.ts`
- `tests/auth/workspace.spec.ts`
- `tests/auth/workspace.test.ts`

Olemassa olevan datattoman foundation-esikatselun smoke-/mobiili-/välilehtiteematestit läpäisivät myös reittimuutosten jälkeen. Sen oma axe-sarja: 32 yhdistelmää, 0 rikkomusta. Näitä ei lasketa yllä olevan uuden Auth/työtila-sarjan 34 yhdistelmään.
