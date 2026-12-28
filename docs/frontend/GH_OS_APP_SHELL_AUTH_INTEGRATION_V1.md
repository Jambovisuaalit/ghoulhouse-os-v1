# GH_OS_APP_SHELL_AUTH_INTEGRATION_V1

## Rajaus ja alkuperä

Autentikoidun sovelluskuoren integraatio, ei valmis ERP eikä tuotantokytkentä.

- Auth-sopimus: PR #10, `2c33159386bc839099e138a5594f9a15518b1831`.
- AppShellin rakenne, tokenit ja komentovalikon lähtö: design system -haaran `04561e695b22dff9937a8f806b7b44acc818c2d2`.
- Julkaisuhetken yhteensovitus: GitHubissa oli jo samanniminen `feat/app-shell-auth-integration-v1`-haara ilman PR:ää. Sen `0499791843640a5aec65094a25bb878da0a2b76b`-snapshot sisälsi auth-lomakehiontaa, organisaatiorekisterin, dashboard-/CRM-valmistelunäkymiä ja entity-komponentteja. Alkuperäinen kuori oli dokumentoidusti keskeneräinen.
- Lopullinen jatkohaara: `feat/app-shell-auth-integration-verified-v1`, pohjana tämä rinnakkaistyön snapshot. Alkuperäistä haaraa ei ylikirjoiteta. Kaikki sen muut sivut ja määrittelydokumentit säilyvät.
- Aluksi erillisessä paikallisessa työssä tehty `/workspace/members` **ei sisälly lopputulokseen**: käytetään olemassa olevaa `/workspace/organization/members`-rekisteriä. Ei rinnakkaista jäsenhallintaa.

Ei main-mergeä, tuotantoenv-muutoksia, live-Auth-asetuksia, tietokantakytkentää, migraatioajoa, uusia maksullisia resursseja tai Vercel Authenticationin heikentämistä. Ei julkista rekisteröitymistä tai puuttuvan konfiguraation korvaamista demoidentiteetillä. Ei uusia riippuvuuksia.

## Reitti-inventaario

Lähde: snapshotien `src/app/**/{page.tsx,route.ts,layout.tsx,not-found.tsx}`, `next.config.mjs`, rekisterit sekä lopullisen buildin reittitaulukko. Layout ei itsessään ole avattava URL.

| Reitti | Toiminta | Pääsy ja toteutuksen tila |
|---|---|---|
| `/` | GET → /foundation | säilytetty esikatselureitti |
| `/foundation` | GET, 13 suunnitellun moduulin dataton esikatselu | yhteinen AppShell, erillinen preview-rekisteri, ei käyttäjä-/liiketoimintadataa |
| `/dashboard/:path*`, `/chat/:path*`, `/mail/:path*` | redirect → /foundation | vanhojen mallireittien uudelleenohjaus, eivät live-moduuleja |
| `/login` | GET, sähköposti/salasana | kanoninen kirjautuminen |
| `/auth/login` | GET → /login | yhteensopivuus |
| `/auth/sign-in` | POST, kirjautuminen | Origin, validointi, Auth-varmennus |
| `/auth/invite` | GET, kutsun vastaanotto / aktivointilomake | GET ei kuluta tokenia; activate=true saman sivun tila |
| `/auth/confirm` | POST, kutsun vahvistus | Origin + invite-token |
| `/auth/callback` | GET, PKCE-koodinvaihto | peritty turvallinen auth-sopimus, ei recovery-pääsyä työtilaan |
| `/auth/activate` | GET → /auth/invite?activate=true | yhteensopivuus |
| `/auth/password` | POST, kutsun jälkeinen salasanan asetus | varmennettu aktivointi-istunto |
| `/auth/forgot-password` | GET, palautuspyyntö | auth-layout |
| `/auth/recover` | POST, palautusviestin pyyntö | geneerinen vastaus ja Origin, ei signupia |
| `/auth/reset-password` | GET, uuden salasanan lomake | recovery-token ei kulu GETillä |
| `/auth/reset-password/complete` | POST, tokenin vahvistus + salasanan päivitys | eristetty recovery-istunto, ei työtilaistuntoa |
| `/auth/logout` | POST, uloskirjautuminen | paikallinen siivous + palvelimen revokaatiopyyntö |
| `/auth/pending` | GET, jäsenyyden odotus | varmennettu identiteetti; ei organisaation työtilaa |
| `/auth/select-organization` | GET, organisaation valinta | vain omat aktiiviset jäsenyydet aktiivisissa organisaatioissa |
| `/workspace` | GET, nykyisen organisaation työtila | aktiivinen SSR-konteksti ja yhteinen autentikoitu layout |
| `/workspace/profile` | GET, oma profiili | aktiivinen konteksti + oma subject + self-profile RLS |
| `/workspace/profile/save` | POST, oman näyttönimen tallennus | Origin, validointi, jäsenyys ja self-profile RLS |
| `/workspace/settings` | GET, selaimen teema-asetus | aktiivinen konteksti |
| `/workspace/organization` | POST, organisaatiovalinta | jäsenyys luetaan uudelleen; HttpOnly-eväste ei itsessään valtuuta |
| `/workspace/organization/[section]` | GET, alla eritellyt osiot | olemassa olevat lukunäkymät ja valmistelutilat |
| `/workspace/organization/member/[id]` | GET, jäsenkortti | organisaatiorajattu haku + members_read; historia lisäksi audit.read |
| `/workspace/dashboard/[id]` | GET, roolikohtaiset valmistelunäkymät | `.read`-oikeus, mutta mittareiden tietolähteet puuttuvat |
| `/workspace/crm/[section]` | GET, CRM-valmistelunäkymät | sales.read; create/import lisäksi sales.create; ei tallennusta |
| `/403`, `/404` | GET, geneeriset virhesivut | todelliset HTTP 403/404, ei tietueen olemassaolon paljastamista |
| tuntematon reitti | Next not-found | 404; tuntematon /auth-reitti hylätään proxyssa |
| `/robots.txt`, `/icon/*`, `/apple-icon` | generoidut metatiedot | ei auth-/liiketoimintatoimintoja |

`/_not-found` on Nextin sisäinen build-reitti, ei uusi navigaatiokohde.

### Dynaamisten reittien osiot

- Organization: `overview` näyttää aktiivisen organisaation nimen/tunnisteen/tilan. `members` näyttää jäsenyydet, `roles` roolikatalogin ja `permissions` oikeusmatriisin: `organization.members_read`. `audit` lukee organisaation auditointitapahtumia: `audit.read`. `invites` ja `pending` ovat estettyjen muutostoimintojen odotustiloja, eivät toimivia hyväksyntä-/kutsuprosesseja.
- Dashboard: `management`, `sales`, `accounts`, `production`, `finance`, `hr`, `technical`, oikeudet olemassa olevasta dashboard-rekisteristä. Mittarit näyttävät Ei saatavilla; niitä ei hyväksytä oikeiksi tunnusluvuiksi tässä PR:ssä.
- CRM: `overview`, `companies`, `contacts`, `create`, `import`, `duplicates`. Ei tiedostojen vastaanottoa tai tiedon tallennusta. Pohjan provisional-liiketoimintasääntöjä ei muuteta hyväksytyiksi tämän kuorityön perusteella.
- Member detail: UUID-muodon tarkistus, jäsenyyden organisaatiorajaus, roolien luku sekä audit-oikeudella historia. Ei roolien muuttamista tai jäsenyyden keskeyttämistä.

Näiden rinnakkaistyössä lisättyjen kaikkien sivujen ja tietolähteiden täydellistä toiminnallisuutta ei väitetä tämän kuoren testinäytöksi. Aiemmat etusivun dashboard-/CRM-linkit ja niiden palvelinguardit säilyvät.

## SSR ja käyttöoikeusrajat

1. Olemassa oleva `verifiedPasswordUser` varmentaa käyttäjän Auth-palvelun `getUser`-vastauksesta, kutsun/sähköpostivarmennuksen ja password-AMR:n. Invite-only-asetukset varmistetaan palvelimella. Ei asiakkaan ilmoittamaa roolia.
2. `loadWorkspace` hakee vain varmennetun subjectin aktiiviset jäsenyydet ja aktiiviset organisaatiot käyttäjän omalla session-asiakkaalla. Puuttuvaa konfiguraatiota ei korvata fixtuurilla sovelluksessa.
3. Aktiivinen valinta hyväksytään vain tästä listasta. Puuttuva jäsenyys → pending, puuttuva valinta → select-organization, tietopalvelun katkos → suljettu virhetila.
4. Proxy siirtää refresh-evästeet ja tarkistaa reittipääsyn. Async-layout, sivut ja POST-käsittelijät tarkistavat oman kontekstinsa. Layout ei yksin ole valtuutusraja: Next voi säilyttää sen asiakasnavigaatiossa.
5. Organisaationvaihto on POST + redirect. Kuoren linkit tekevät täyden navigaation, jolloin palvelinprojektio lasketaan uudelleen. Oikeuden muuttuminen ei lupaa reaaliaikaista vanhan välilehden tyhjennystä; seuraava suojattu pyyntö tarkistetaan.

## Yhteinen kuori ja navigaatio

- Yksi `AppShell`, erilliset foundation- ja authenticated-adapterit. Ei kahta rinnakkaista sivupalkkitoteutusta.
- Auth-layoutin kuori saa SSR:ltä vain varmennetut jäsenyydet, valitun organisaation, oman profiilin näyttönimen ja suodatetut reitit. Ei muiden profiilien tai sähköpostien hakua kuorta varten.
- `operationalRoutes`: työtila, oma profiili, asetukset, organisaation perustiedot, jäsenrekisteri, roolikatalogi, oikeusmatriisi ja auditointiloki. Keskeneräisiä moduuleja ei naamioida toteutetuiksi toiminnoiksi.
- `visibleRoutes` käyttää olemassa olevaa `requirePermission`-tarkistinta ja `gh_has_permission`-RPC:tä käyttäjän SSR-session kautta. Vain tarkka boolean true hyväksytään. Sama suodatettu lista sivupalkille ja komentovalikolle.
- Linkin piilottaminen ei valtuuta: rekisteröity reittioikeus tarkistetaan proxyssa, ja sivu/tietofunktio tarkistaa oikeuden ennen lukua. Teknisen ylläpitäjän rooliin ei lisätty HR-, talous- tai jäsenrekisterin ohitusta. Ei service-role-asiakasta tai pysyvää oikeusvälimuistia.
- Jäsenrekisteri säilyttää aiemman taulukon, jäsenkorttilinkit ja luontiajan. `readMembers` tarkistaa oikeuden, rajaa organisaatioon, validoi palautuneet rivit ja hakee enintään 101 riviä; 100 näytetään ja katkaisu ilmoitetaan. Täysi sivutus ei ole valmis. Tunnisteet ovat henkilötietoja, vaikka näyttönimiä ei yhdistetä.
- Työpöytäsivupalkki, tabletin kuvakepalkki ja mobiilin suljettava navigaatio. Nykyisen sivun aria-current; jäsenkortilla jäsenrekisteri nykyisenä sijaintina. Tuntemattomalla alireitillä mobiilifokus ei jää piiloon.
- Organisaatio-/käyttäjävalikot ovat natiiveja disclosureja, eivät keskeneräistä ARIA-menua. Escape palauttaa fokuksen, ulkopuolinen osoitintapahtuma sulkee ja vain yksi valikko on auki.
- Ctrl/Cmd+K, näkymähaku, tyhjätila, Escape, Tab-reunakierron ja fokuksen palautus. Ei vielä globaalia liiketoimintatietojen hakua tai pikaluontia.

## Testaus ja löydösten korjaukset

- Oikea SDK ja Next production-build paikallista, satunnaiseen loopback-porttiin luotua Auth/PostgREST-protokollafixtuuria vasten. Fixtuuri ei ole Supabase/GoTrue/PostgreSQL eikä deployattu auth-bypass.
- 31 integraatiotestin sarja: identiteetti, jäsenyys, organisaatiovalinta, peruminen, oma profiili, navigaatio, suoran jäsenluvun guard, RPC:n ei-boolean-/virhevastaukset ja vieraan organisaation rivin hylkäys.
- 26 Playwright-testiä aktivoitu/pois käytöstä -ajot mukaan luettuna: SSR-HTML, oikeusmuutokset, organisaationvaihto, suora URL, kirjautuminen/palautus, profiili, logout, komentovalikko, fokus, responsiivisuus ja jäsenyyttä vailla olevan käyttäjän estot.
- Kuoren axe-matriisi 40 yhdistelmää: 5 leveyttä (1280/1024/768/390/320), 2 teemaa, 4 kuori-/valikkotilaa. Pohjan Auth/workspace/virhesivujen matriisi lisäksi 34. Tulokset lopullisesta yhteensovitetusta lähteestä kirjataan PR:ään; ei täydellinen WCAG-hyväksyntä.
- Foundationin ankkuri-, historia-, mobiilifokus-, tablet-rail- ja välilehtiteematestit säilytetty; kohdistus hrefiin vanhan tasaisen järjestyksen sijaan. Sen oma axe-matriisi on 32 yhdistelmää.
- Korjattu testissä havaittu komentovalikon Escape: hakukenttä ei enää kuluta ensimmäistä sulkemispainallusta. Tab-kierto ei jätä fokusta dokumentin runkoon.
- Rinnakkaishaaran auth-layoutin kiinteä vaalea kortti sekoittui tumman teeman kenttä-/tekstiväreihin. Tausta, teksti ja kortti kytkettiin olemassa oleviin semanttisiin tokeneihin säilyttäen asettelu ja auth-logiikka. Saavutettavuustestiä ei ohitettu.
- Muutettuun organisaation osiosivuun lisättiin eksplisiittinen ReactNode-tyyppi tyypittämättömän body-muuttujan tilalle.

## Avoimet julkaisuportit

- **BLOCKED:** oikean hyväksytyn Supabase-testiympäristön Auth/PostgREST/RPC/RLS-ketju, sähköpostit, tokenien vanheneminen, HTTPS ja session revokaatio. Paikallinen fixtuuri ei todista niitä.
- **FAIL:** rinnakkaishaarasta periytyy täyden lint/check-kierroksen virheitä myös alkuperäisen generoidun tyyppitiedoston muotoiluvirheen lisäksi: CRM:n scroll-region/tabIndex, entity-komponenttien vastaavat kohdat sekä muotoilu/importtijärjestys. Muuttumattoman pohjasnapshotin tarkistus ajettiin vertailuksi. Tarkka lukumäärä ja uuden koodin rajattu check raportoidaan PR:ssä.
- **BLOCKED:** db:test pysähtyy ennen SQL-ajoa vanhojen manifestinimien ja nykyisten migraationimien ristiriitaan. Ei uusia SQL-/PostgreSQL-testituloksia tästä PR:stä; ei migraatioiden uudelleennimeämistä.
- **UNVERIFIED:** native Safari/iOS, manuaalinen ruudunlukijatestaus ja uusien rinnakkaisten liiketoimintavalmistelusivujen hyväksyntä.
- Preview-tarkistus kattaa vain lopullisen PR-headin tavoitettavat tilat. Vercelin READY ei ole todiste autentikoidun työtilan live-toiminnasta tai hosted-E2E-ajosta.

**GO:** kuori-integraation katselmointiin testinäytön perusteella. **NO-GO:** tuotantokäyttöön. Seuraava pienin kokonaisuus on pohjan tarkistusporttien korjaus ja aidon eristetyn Supabase-ketjun hyväksyminen. Tuotannon asetusten muuttaminen tarvitsee erillisen luvan.


## Lopullinen paikallinen näyttö snapshot-pohjaisesta yhteensovituksesta

31/31 integraatiotestiä, build, tsc ja 25/25 + 1/1 Playwright-testiä läpäisivät yhteensovitetusta lähteestä. Kuoren 40 ja auth/workspace/virhesivujen 34 axe-yhdistelmää läpäisivät ilman rikkomuksia. Kirjautumisen teemakontrastin regressio korjattiin ennen viimeistä ajoa. Uusia paketteja ei asennettu sovelluksen riippuvuuksiin; aiempi audit ilmoitti 0 haavoittuvuutta.

Pohjasnapshotin koko check: 34 virhettä ja 10 varoitusta. Yhteensovitettu koko check: 28 virhettä ja 10 varoitusta; täydet lint/check-portit eivät läpäise. Muutetun koodin rajattu check läpäisee yhdellä säilytetyllä roolikatalogilistan index-key-varoituksella. Virheitä ei piilotettu tai sääntöjä löysennetty. Tuotanto-NO-GO säilyy.

Työn aikana alkuperäisen haaran head eteni edelleen committiin `74a5409c3fd8ffb4e9b26cb0c76e76d6f737eae9` (projektityötilan pohja). Tämä raportti ja testitulokset koskevat nimenomaisesti pohjasnapshotin `0499791` päälle rakennettua lähdettä. Myöhemmin rinnakkaishaarassa lisättyä projektityötä ei ole poistettu tai hyväksytty näillä testeillä. PR:n base-haaran eteneminen ja mahdolliset yhdistämiskonfliktit on katselmoitava ennen mergeä; sitä ei tehdä automaattisesti.

## Muutetut tiedostot suhteessa pohjasnapshotiin

- `docs/frontend/GH_OS_APP_SHELL_AUTH_INTEGRATION_V1.md`
- `playwright.auth.config.ts`
- `scripts/foundation-browser-qa.cjs`
- `scripts/mobile-navigation-theme-qa.cjs`
- `src/app/auth/layout.tsx`
- `src/app/foundation/foundation.css`
- `src/app/foundation/module-icon.tsx`
- `src/app/foundation/workspace-shell.tsx`
- `src/app/workspace/layout.tsx`
- `src/app/workspace/organization/[section]/page.tsx`
- `src/components/ghoulhouse/app-shell.css`
- `src/components/ghoulhouse/app-shell.tsx`
- `src/components/ghoulhouse/authenticated-shell.tsx`
- `src/components/ghoulhouse/command-menu.tsx`
- `src/components/ghoulhouse/module-icon.tsx`
- `src/components/ghoulhouse/tokens.css`
- `src/components/ghoulhouse/workspace-controls.tsx`
- `src/lib/navigation/route-registry.ts`
- `src/lib/navigation/server.ts`
- `src/lib/navigation/visibility.ts`
- `src/lib/workspace/members.ts`
- `src/proxy.ts`
- `tests/auth/contract.spec.ts`
- `tests/auth/fixture.ts`
- `tests/auth/shell.spec.ts`
- `tests/auth/workspace.spec.ts`
- `tests/auth/workspace.test.ts`
