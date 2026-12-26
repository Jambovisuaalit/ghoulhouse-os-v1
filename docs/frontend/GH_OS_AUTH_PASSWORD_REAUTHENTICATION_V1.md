> **Päivitetty P0.1-toteutus tämän tiedoston lopussa.** Alla oleva alkuperäinen testinäyttö koskee lähtöcommittia ef31eb9. Nykyinen normaali kirjautuminen ei vaadi historiallista invited_at-kenttää; kutsuaktivoinnin valtuutus säilyy erillisenä.

# GH_OS_AUTH_PASSWORD_REAUTHENTICATION_V1

## Rajaus ja varmennettu nykytila

Työhaara `fix/auth-password-reauthentication-v1`. Kehityspohja **85287de1acbd2d2cbb5bb6b4b81d55b6c18bfdcf / PR #22**. Avoimet PR:t tarkastettu: käytössä on jo yhteinen Supabase SSR -malli, sitä ei korvata rinnakkaisella autentikoinnilla. GitHubin lähde- ja lockfile tarkastettu. Next **16.5.3**, @supabase/ssr **0.12.7**, supabase-js **2.121.0** säilyvät.

Vercelin tuotantoluku vahvisti **release/production-implementation-v1 / 0e30cb4b92f9c69b015c9e86e6ef448aafbc7a1d**-commitin ja `ssoProtection.deploymentType=all`. Tuotantoon ei kirjoitettu eikä kirjauduttu. Työn uusi koodi ei ole tuotannossa. Kohde-Supabase `twrpjexrsicaifnleewa` on ilmoitettu tuotantoprojekti, EI tähän tehtävään hyväksytty erillinen testikohde.

Projektin hallittu resurssilista ei palauttanut kohdeprojektin Supabase-resurssia. Ainoa saatavilla oleva Supabase-connector on sidottu eri projektiin. Sen tokenia ei haettu eikä yhteyttä käytetty. Ei Docker/Podman-ajuria/socketia paikalliselle aidolle Supabase-pinolle. **Live-asetusten auditointi ja aidon erillisen Supabasen integraatiotesti ovat BLOCKED.** Tunnuksia ei pyydetä keskusteluun; puuttuvat avainarvot syötetään käyttäjän toimesta hyväksyttyihin ympäristöasetuksiin.

## Ympäristökytkennän rajattu lisänäyttö

Vercelin env-listaus vahvisti, että tuotannossa on NEXT_PUBLIC_SUPABASE_URL-, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY-, GH_OS_APP_ORIGIN- ja GH_OS_AUTH_ENABLED-konfiguraatiot. GH_OS_AUTH_ENABLED on käytössä. Preview-listassa nämä esiintyvät vain vanhan `feat/production-ui-finalization-v1`-haaran kohdistuksena. Uuteen reauth-haaraan ei asetettu uusia arvoja tai tuotantoprojektia testikohteeksi.

Listaus näyttää osoitearvot lyhennettyinä; se ei yksin varmenna koko URL-/origin-/allowlist-yhteensopivuutta tai palvelinyhteyttä. Avaimen arvoa ei kirjata tähän raporttiin eikä sitä käytetty live-testeihin. Tuotannon Supabase-konfiguraation olemassaolo on eri asia kuin hyväksytty erillinen testiympäristö tai pääsy Management API:n Auth-asetuksiin. Näitä ei sekoiteta PASS-tilaan.

## Kolme erillistä palvelinprosessia

### 1. Kutsun aktivointi

- `/auth/invite?token_hash=...&type=invite` näyttää salasanan asetuksen, mutta GET ei vahvista tai kuluta tokenia. HTML:n query-muodon validointi ei ole väite tokenin voimassaolosta.
- Lopullinen POST `/auth/password` vaatii uuden salasanan/vahvistuksen ja kutsutokenin. Reitti kutsuu **kiinteästi `verifyOtp(type=invite)`**, ei asiakkaan valitsemaa tarkoitusta.
- Clientin cookie jar on aluksi tyhjä, vain palvelimen muistissa. Selaimen tavallinen/OTP-istunto ei anna valtuutta eikä voi korvata tokenia. Tarkistetaan palvelimen `getUser`, kutsuttu+email-confirmed+ei-anonyymi identiteetti. Provider varmentaa tokenin vanhenemisen ja kertakäyttöisyyden.
- Uusi salasana ja token validoidaan ennen kertakäyttöisen tokenin kuluttamista. Verifioinnin tuottamaa istuntoa ei palauteta selaimeen tai tallenneta välivaiheen evästeeksi. Päivitys tapahtuu samassa palvelinpyynnössä, jonka jälkeen global signout pyydetään ja paikalliset selaimen auth-/org-evästeet tyhjennetään. Normaali salasanakirjautuminen vaaditaan.
- `/auth/confirm` säilyy POST-yhteensopivuusosoitteena SAMALLE täydelle token+salasanaoperaatiolle, ei token-only-istunnon luontina. `/auth/activate` / `activate=true` ilman tokenia ei anna valtuutta.
- **Vanha yleinen PKCE-callback ei enää vaihda koodia aktivointi-istunnoksi**: koodista ei tässä toteutuksessa pystytä erottamaan käyttötarkoitusta luotettavasti. Se ohjaa geneerisesti kirjautumiseen muuttamatta olemassa olevia selainevästeitä. Tämä on tarkoituksellinen fail-closed-yhteensopivuusmuutos, ei salattu regressio.

### 2. Unohtuneen salasanan palautus

- Geneerinen `/auth/forgot-password`-pyyntö säilyy, ei käyttäjätilien olemassaolon paljastusta.
- `/auth/reset-password?token_hash=...&type=recovery` näyttää lomakkeen; lopullinen POST `/auth/reset-password/complete` käyttää **kiinteästi `verifyOtp(type=recovery)`**.
- Sama eristetty palvelinasiakas-/siivousmalli kuin aktivoinnissa, mutta eri tarkoitus. Invite-token ei kelpaa recoveryyn eikä recovery-token aktivointiin. Tavallinen käyttäjäistunto ei korvaa kumpaakaan.
- Providerin hylkäämä vanhentunut/käytetty token, väärä tarkoitus, virheellinen lomake tai palvelukatkos ei tuota onnistumista. Kulutettua tokenia ei palauteta käyttöön myöhemmän päivitysvirheen vuoksi; käyttäjä pyytää uuden linkin.

### 3. Kirjautuneen käyttäjän normaali salasananvaihto

- Uudet `/auth/change-password` ja POST `/auth/change-password/complete`, linkki nykyisissä asetuksissa. Vain oma varmennettu password-AMR-identiteetti; ei liiketoimintaroolin tai organisaation ylläpito-oikeutta.
- Sivulla ja POSTissa varmennetaan käyttäjä. Palvelin ottaa sähköpostin `getUser`-identiteetistä, EI lomakkeen email/user_id/arvosta, asiakasmetadatasta tai viimeisimmän kirjautumisen aikaleimasta.
- **Nykyinen salasana on pakollinen**. Se varmennetaan `signInWithPassword`-kutsulla täysin erillisessä palvelinasiakkaassa. Uudelleen varmennetun subjectin tulee olla täsmälleen sama kuin alkuperäisen käyttäjän. Reauth-istuntoa ei anneta selaimeen.
- `updateUser({password,current_password})` lähettää nykyisen salasanan myös providerin varsinaiseen päivitysoperaatioon. SDK-version asennettu UserAttributes tukee tätä kenttää. Providerin require-current-password-/secure-change-käyttäytyminen ja atomiset rinnakkaisuustilanteet täytyy vielä vahvistaa oikeassa Supabasessa; niiden asetusta ei muutettu.
- Uusi salasana 12–128 merkkiä, vahvistus täsmää, uuden tulee poiketa nykyisestä. Ei pysyvää/monikäyttöistä reauth-ticketiä, uusia omia bearer-token-/allekirjoitusavaimia tai käyttäjien välistä välimuistia. Valtuutus elää vain kyseisessä palvelinoperaatiossa. Onnistuneen vaihdon jälkeen vanha salasana ei kelpaa uuteen reauthiin.
- Global signout pyydetään, selaimen auth/org-evästeet tyhjennetään ja uusi salasanakirjautuminen vaaditaan. Virheessä eristetty uusi session siivotaan best effort paikallisella signoutilla.

## Osittaisen onnistumisen käsittely

Salasanan muutos ja kaikkien refresh-istuntojen revokaatio eivät muodosta yhtä provider-transaktiota. Jos salasana muuttui mutta global signout epäonnistui, vaste on **password_change_unconfirmed**, ei onnistumisviesti: tämän selaimen evästeet tyhjennetään ja käyttäjälle kerrotaan, että kaikkien istuntojen perumista ei vahvistettu. Tokenia tai aiempaa valtuutusta ei palauteta uudelleenkäytettäväksi. Ennen päivitystä tapahtuvassa normaalin vaihdon virheessä näytetään geneerinen virhe muuttamatta tavallista käyttäjäistuntoa.

Globaalin signoutin onnistuminenkaan EI lupaa jo myönnetyn access JWT:n välitöntä kaikkialla mitätöitymistä. Supabasen dokumentoitu raja: refresh-tokenit perutaan, access-token voi olla voimassa exp-aikaan asti. Sovellus tarkistaa getUserin, aktiiviset jäsenyydet ja oikeudet uudelleen, mutta siinä ei ole uutta session_id-denylistaa. Oikea JWT-TTL, session-timeout, MFA ja revokaatiopolitiikka pitää hyväksyä ja testata erikseen.

## CSRF, evästeet, CSP ja XSS

- Olemassa oleva täsmällinen Origin-vertaus konfiguroituun GH_OS_APP_ORIGIN-arvoon, vain urlencoded POST, 16 KiB stream-raja ja duplikaattiavainten hylkäys säilyvät. Lomakkeet eivät ota callback/next-kohdetta asiakkaalta.
- SDK:n cookieOptions, selain-/palvelinclientien asetukset, chunking tai HttpOnly-malli **eivät muutu**. SameSite=lax ja HTTPS Secure säilyvät. SDK:n oletus httpOnly=false on selainclientin yhteensopivuuspäätös, ei tässä kiristetty asetukseksi ilman testejä.
- private/no-store, strict-origin Referrer-Policy, nosniff ja X-Frame-Options säilyvät. Lisätty toimiva **CSP-perustaso**: `object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'` auth/privateResponse-vastauksiin. Se estää objektit, upotuksen, vieraan base-osoitteen ja cross-origin-lomakelähetyksen.
- CSP-perustaso EI ole täydellinen script-src/XSS-suoja. Root-layoutissa on nykyisiä inline-teemaskriptejä; nonce-pohjainen tiukka script-CSP vaatii erillisen koko layoutin/staattisen renderöinnin yhteensopivuusajon. Ei unsafe-inline/-eval-lisäystä tai virheellistä "täysi XSS-suoja" -väitettä.
- Ei uusia salasana-, token-, session- tai provider-virhelokeja. Sivu ei kaiuta nykyistä/uusia salasanoja takaisin. React renderöi tekstit escapattuina, ei raw HTML:ää lomakearvoista. Testien screenshotit/trace eivät sisällä syötettyjä salasanoja tarkoituksella.
- Token_hash on henkilökohtainen sensitiivinen valtuutus ja esiintyy edelleen sähköpostin URL-queryssä/lomakkeessa. Sovellus ei lokita sitä, mutta infrastruktuurin URL-lokien redaktointi, selaushistoria, retention ja linkkien turvallinen jakelu tarvitsevat erillisen käyttöönottohyväksynnän. CSP/Referrer-Policy ei poista URL:ää kaikkialta.

## Supabase Auth -asetusten auditointimatriisi

Kohde: **twrpjexrsicaifnleewa**. Ellei toisin mainita, taulukko EI sisällä live-asetusarvoja. Sopivaa hallittua read-only-yhteyttä ei ole käytettävissä. Tuotantoprojektin asetuksia ei muutettu.

| Kohde | Koodissa todettu / vaatimus | Live-tila |
|---|---|---|
| Secure password change / reauthentication | Normaali vaihto tekee tuoreen current-password signin + saman subjectin tarkistuksen; current_password myös updateUseriin. Provider-nonce/current-password-asetus vahvistettava | **BLOCKED**, ei väitettä ON/OFF |
| Salasanavaatimukset | Aktivointi/reset/normal 12–128 merkkiä ja vahvistus. Leaked-password/merkkiluokat ovat providerin politiikkaa | **BLOCKED**, ei tunnettua nykyarvoa |
| Sähköpostivarmennus | getUser.email_confirmed_at vaaditaan. invited_at vaaditaan vain invite-tokenin aktivoinnissa (P0.1-jatko). Julkinen signup ja anonymous runtime-settings tarkistetaan fail-closed | **BLOCKED**, ei koko projektin live-auditointia |
| Invite TTL | verifyOtp invite valvoo providerin aikarajaa ja kertakäyttöisyyttä. GET ei kuluta | **BLOCKED**, sekuntiarvo tuntematon |
| Recovery TTL | verifyOtp recovery valvoo providerin aikarajaa ja kertakäyttöisyyttä | **BLOCKED**, sekuntiarvo tuntematon |
| Rate limits / anti-abuse | Ei provider-kontrollien ohitusta, ei uutta muistirajoitinta globaaliksi suojaksi väitettynä; signin/recover rajat ja CAPTCHA täytyy hyväksymistestata | **BLOCKED** |
| Session-/JWT-asetukset | No-store, getUser/claims, refresh-proxy, signout local/global; ei välittömän JWT-mitätöinnin lupausta | **BLOCKED**, JWT-TTL/inactivity/max-lifetime eivät tiedossa |
| Redirect allowlist ja SiteURL | Kohteet muodostetaan kiinteästä konfiguroidusta originista, ei Host-/next-arvoista | **BLOCKED**, nykyinen allowlist tuntematon |
| MFA-valmius | Nykyinen SDK tukee providerin MFA:ta, mutta sovelluksessa ei ole aal2-/challenge-UI:ta tai pakollista MFA-step-upia. Provider-virhe sulkee nykyisen polun | **DECISION_REQUIRED / BLOCKED** live-politiikalle |
| Vercel Authentication | deploymentType=all luettu nyt | **PASS**, ei muutettu |

**Erillisen Supabase-testiympäristön koko ketjun hyväksyntä: BLOCKED.** Paikallinen fixtuuri ei ole GoTrue/PostgREST. Uusi koodi ei sisällä yhteyttä väärän projektin connectoriin tai kirjautumisohitusta.

## Sähköpostipohjien ja yhteensopivuuden käyttöönottoportti

Erikseen hyväksytyn testiympäristön kutsupohja:
`{{ .SiteURL }}/auth/invite?token_hash={{ .TokenHash }}&type=invite`

Palautuspohja:
`{{ .SiteURL }}/auth/reset-password?token_hash={{ .TokenHash }}&type=recovery`

Vain täsmälliset hyväksytyn ympäristön origin-/redirect-kohteet. Vanha PKCE/implicit session → /auth/activate -ketju EI anna uuden mallin aktivointivaltuutusta. Jo vahvistettu/vanha kutsu vaatii uuden kutsulinkin, ei paluuta session-only-salasananvaihtoon. Tämä voi estää aiempien sähköpostien aktivoinnin ja on näkyvä rollout-portti. Tuotannon pohjia/allowlistia ei muokattu.

## Testien lähtö ja lopputulosten tulkinta

Muuttumaton lähtösarja ajettiin ensin: **27/27**. Sama auth/workspace-sarja säilytetään korjattuna; kaksi vanhaa tarkoitusta muutettiin uuden turvasopimuksen mukaisiksi: token-only-confirm ei enää myönnä istuntoa ja unclassified-PKCE-success muuttui deny-testiksi. Muita vanhoja identiteetti-/CSRF-/tenant-/refresh-/recoverytestejä ei poisteta.

Uudet 12 integraatiotestiä: session-only aktivointi/reset-esto, tarkoitusten eristys, expired invite/recovery, one-use ilman browser sessionia, validointi ennen kulutusta, nykyinen salasana ja identity, onnistunut vaihto/vanhan replay, eri subject, CSRF/duplikaatit/no-op, provider write/revoked, osittaisen revokaation unconfirmed sekä CSP-header. Yhteensä **39 auth-integraatiotestiä** paikallisessa protokollafixtuurissa. Fixtureen lisätty expiry-/provider-failure-/identity-kontrollit eivät muuta oikean sovelluksen autentikointia.

Uusi Playwright-sarja testaa kirjautuneen käyttäjän reittiohituksen estot, virheellinen/oikea current-password, logout+vanhan salasanan hylkäys+uusi login, expired/purpose-swap ja kuuden uuden auth-sivu/kokoyhdistelmän axe. Nykyiset auth/työtila/frontend-sarjat ajetaan lisäksi production-buildilla. Lopulliset tulokset, julkaistu SHA, CI:n todellinen kattavuus ja preview-esto kirjataan PR-kuvaukseen vasta varmentamisen jälkeen.

## Päätös

**GO:** koodikatselmointi ja eristetyt paikalliset testit niiden toteutuneen näytön perusteella. **NO-GO tuotantoon / live-hyväksyntään** ennen erillistä Supabase-varmennusta, providerin current-password-/reauth-politiikkaa, email-template/redirect-migraatiota, session-/rate-limit-/MFA-päätöksiä ja erillistä tuotantoasetusten/julkaisun hyväksyntää. Ei tuotantomigraatioita tai RLS/RBAC-muutoksia tässä tehtävässä.

Lähteet (luettu 26.12.2026):
- https://supabase.com/docs/guides/auth/password-security (secure change, current password, reauth)
- https://supabase.com/docs/guides/auth/passwords (supabase-js current_password v2.102.0+)
- https://nextjs.org/docs/app/guides/content-security-policy (tiukan nonce-CSP:n layout-/renderöintirajat)
- Asennetun @supabase/auth-js UserAttributes.current_password-tyyppi; koodin version-lukitus.

## Muutetut tiedostot

- `docs/frontend/AUTH_ROUTE_CONTRACT_V1.md`
- `docs/frontend/GH_OS_AUTH_PASSWORD_REAUTHENTICATION_V1.md`
- `package.json`
- `playwright.auth.config.ts`
- `scripts/auth-e2e.ts`
- `src/app/auth/activate/page.tsx`
- `src/app/auth/callback/route.ts`
- `src/app/auth/change-password/complete/route.ts`
- `src/app/auth/change-password/page.tsx`
- `src/app/auth/confirm/route.ts`
- `src/app/auth/invite/page.tsx`
- `src/app/auth/login/page.tsx`
- `src/app/auth/password-field.tsx`
- `src/app/auth/password/route.ts`
- `src/app/auth/reset-password/complete/route.ts`
- `src/app/auth/reset-password/page.tsx`
- `src/app/workspace/settings/page.tsx`
- `src/lib/auth/http.ts`
- `src/lib/auth/password-flows.ts`
- `src/proxy.ts`
- `tests/auth/auth.spec.ts`
- `tests/auth/fixture.ts`
- `tests/auth/integration.test.ts`
- `tests/auth/reauthentication.spec.ts`
- `tests/auth/reauthentication.test.ts`


## GH_OS_PRODUCTION_COMPLETION_V1 — P0.1-jatko, 26.12.2026

Kohde pysyy samana: Jambovisuaalit/ghoulhouse-os-v1, Supabase twrpjexrsicaifnleewa, Vercel ghoulhouse-os-v1, ghoulhouse.app. Ei uusia projekteja, repositorioita tai staging-selvityksiä. Tämän dokumentin aiemmat erillistä testiympäristöä koskevat seuraavat toimet eivät ole uusi ympäristövaatimus. Live-tulos puuttuu edelleen eikä fixtuuria tulkita live-näytöksi.

### Toiminnalliset korjaukset

- Juuriosoite ohjautuu `/workspace`-polulle esittelyn sijaan. Allekirjoittamaton tai virheellinen istunto ohjautuu kirjautumiseen; voimassa oleva salasanaistunto tarkistetaan palvelimella ja jäsenyys-/organisaatiovalinta säilyy. `/foundation` säilyy erillisenä esittelyreittinä, ei järjestelmän etusivuna.
- Historiallinen `invited_at` EI ole normaalin sisäänkirjautumisen ehto. Supabase Adminin tai migraation kautta aiemmin perustettu käyttäjä voi olla vahvistettu ilman kutsuaikaleimaa. Aiempi testi todisti eston; uusi olemassa olevan käyttäjän hyväksyntätesti epäonnistui ennen korjausta (39 pass / 1 fail).
- Tämä on tarkoituksellinen muutos käyttäjäkelpoisuuteen: providerin varmentama ei-anonyymi sähköpostikäyttäjä saa salasana-AMR-istunnolla siirtyä jäsenyystarkistukseen ilman kutsuhistoriaa. Julkinen rekisteröityminen ja anonyymi Auth pysyvät provider-asetustarkistuksella estettyinä. Aktiivinen jäsenyys aktiiviseen organisaatioon vaaditaan työtilaan; ilman sitä käyttäjä jää `/auth/pending`-sivulle. Omat profiilit ja jäsenyydet luetaan samoista olemassa olevista tauluista; mitään ei luoda tai myönnetä automaattisesti.
- Aktivoinnin `invite`-token vaatii edelleen kutsutun käyttäjän ja OTP-vastauksen käyttäjän sekä `getUser`-identiteetin täsmäämisen. Recovery-token ja normaali nykyisellä salasanalla varmennettu vaihto toimivat myös ennen kutsukäytäntöä perustetulle vahvistetulle käyttäjälle. Tavallinen istunto ei edelleenkään korvaa kumpaakaan tokenia.
- Organisaatiovalinnan vanhentunut teksti, joka väitti kaikkien liiketoimintatyönkulkujen puuttuvan, korvattu oikeuksiin perustuvalla ohjeella. Ei RBAC/RLS-, rooli-, SDK-eväste- tai riippuvuusmuutoksia.

### Rajattu varmennus

- Korjattu auth-integraatiosarja: **42/42 PASS**, mukaan lukien aiempi kattavuus ja vahvistamattoman/anonyymin identiteetin estot sekä olemassa olevan käyttäjän recovery/current-password.
- Yritysmallin 4/4 ja kaupallisen moottorin 4/4 testit, tietokannan 786 SQL-tarkistusta ja tyyppien drift-tarkistus PASS. Ei ajettu ulkoista tietokantaa vasten.
- Lint, koko repository-check, TypeScript ja production-buildin käännös PASS. Tarkastuksessa on ei-estäviä varoituksia; sääntöjä ei poistettu. Lopullinen täysi selainajo ja GitHub-headin tulos kirjataan PR #23:een valmistuttuaan. Täyden buildin jälkeinen laatutarkistus ilmoittaa edelleen 73 ei-estävää varoitusta ja 14 infoa; niitä ei piilotettu.
- Ensimmäinen paikallinen build-yritys pysähtyi testikloonin ulkopuolelle osoittavaan node_modules-symlinkkiin; korjattu vain paikallinen hakemisto, ei Next-konfiguraation turvarajoja tai riippuvuuksia.

### Todellinen tuotantoraja ja seuraava toteutustoimi

Vercelistä luettu tuotantocommit on edelleen 0e30cb4b92f9c69b015c9e86e6ef448aafbc7a1d ja tuotantokonfiguraation Supabase-host vastaa kanonista projektia. Vercel Authentication on `all`. PR #23:n Preview-haaraan ei ole listattua omaa Auth-env-kohdistusta. Tämän tehtävän aikana ei vaihdettu ympäristömuuttujia, tehty deploy/promotea, yhdistetty PR:ää, lähetetty kutsuja oikeille käyttäjille tai muutettu salasanoja tuotannossa.

P0.1 ei ole toiminnallisesti tuotantovalmis ennen oikean kohteen kirjautumis-/jäsenyys-/oikeuspolun, sähköpostipohjien ja palautuksen varmentamista sekä julkaisua. Tarvittava puuttuva käyttöyhteys koskee olemassa olevaa kanonista projektia, ei uuden ympäristön perustamista. Korjaus sisältää edelleen PR #22:n ja RC1:n muutoksia: koko haaraa ei saa nimetä pelkäksi auth-hotfixiksi tuotantoon ilman pohjan ja migraatiotarpeen tarkastusta. Yksi koottu tuotantohyväksyntä rajataan nimettyyn julkaisucommittiin, tarkastettuun migraatiodeltaan ja tarvittaviin Auth/email/redirect-asetuksiin vasta kun nämä ovat tiedossa; tuntemattomia asetuksia tai sopimusehtoja ei hyväksytä oletuksena.


Täyden ensimmäisen selainajon 37 onnistumisen lisäksi yksi vanha testi pysähtyi strict locator -ristiriitaan: sovelluksen virheilmoitus ja Next.js:n reitti-ilmoittaja molemmat käyttävät alert-roolia. Selektori rajattiin näkyvään oikean virhetekstin sisältävään ilmoitukseen, ja testin tietokantapäivitysten nollatarkistus säilyi. Ei poistettu testiä, piilotettu alerttia tai lisätty retryä. Lopullinen uusi production-buildilla ajettu sarja läpäisi **38 pääsarjan testiä + 1 auth-disabled = 39 Playwright-testiä**. Myös uudelleen ajetut 42 integraatiotestiä, TypeScript ja koko lint/check läpäisivät. Tämä ei ole aidon tuotantopalvelun käyttäjätesti.
