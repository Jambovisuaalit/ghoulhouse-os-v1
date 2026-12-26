# GH_OS_FRONTEND_CI_FAILURE_RESOLUTION_V1

## Kohde ja rajaus

Lähtö `feat/frontend-final-qa-v1` / PR #12, commit `075a9d4a879a1956eab77fa0cb5cf30b3074a6a3`. Työhaara `fix/frontend-ci-failure-resolution-v1`. Ei tuotantoympäristön muutoksia, main-mergeä, tietokantamigraatiota, uusia riippuvuuksia tai Vercel Authenticationin heikennystä.

Aiemman kuori-integraation PR #11 (`20783bb`) uudelleenkäytettävä AppShell, SSR-layout ja navigaatioprojektio sovitettiin QA-haaran olemassa oleviin sivuihin. Ei koko vanhemman tiedostopuun kopiointia eikä uusien moduulien poistamista. Muut nykyiset sivut säilyttävät palvelinpuolen tarkistuksensa. Yhteistä kuorta ei rakennettu kolmatta kertaa.

## Täydelliset CI-virhelokit

Neljän valmistuneen Frontend-jobin täydet lokit haettiin GitHubRead.fetch_check_logs -rajapinnalla. 075a9d4:n kaksi jobia olivat ensin kesken eikä niiden loki ollut vielä saatavilla; haku uusittiin vasta valmistumisen vahvistamisen jälkeen. Alkuperäistä 404:ää ei tulkittu pysyväksi mahdottomuudeksi.

| Run / job | Lähde | Täyden lokin tavut | Havainto |
|---|---|---:|---|
| 51891364184 / 160433329112 | https://github.com/Jambovisuaalit/ghoulhouse-os-v1/actions/runs/51891364184/job/160433329112 | 227506 | lint 24 virhettä, check 105 virhettä; 13 E2E epäonnistui, 18 läpäisi |
| 51891372908 / 160433358278 | https://github.com/Jambovisuaalit/ghoulhouse-os-v1/actions/runs/51891372908/job/160433358278 | 240411 | sama lint/check; 13 E2E epäonnistui, 18 läpäisi |
| 51891567460 / 160433979181 | https://github.com/Jambovisuaalit/ghoulhouse-os-v1/actions/runs/51891567460/job/160433979181 | 243281 | lint 27 virhettä, check 113 virhettä; 14 E2E epäonnistui, 18 läpäisi |
| 51891571590 / 160433992880 | https://github.com/Jambovisuaalit/ghoulhouse-os-v1/actions/runs/51891571590/job/160433992880 | 230972 | sama lint/check; 14 E2E epäonnistui, 18 läpäisi |

Lokien ilmoittamat 62 varoitusta eivät olleet kaikki estäviä virheitä. Alkuperäinen paikallinen koko check toisti 113 virhettä, 62 varoitusta ja 26 infoa. Lokit sisältävät myös buildin, asennuksen, kaikkien vaiheiden tulokset ja artefaktien latauksen, eivät vain virhe-esikatselua.

## Juurisyyt ja korjaukset

1. **Muotoilu ja importit:** Biomen mukainen formatointi ja importtijärjestys koko nykyisessä repossa. `biome.json`, QA-workflowt ja pakettien lukitus säilytetään muuttumattomina. Generoitu `database.production.generated.ts` muotoiltiin työkalulla; tarkistus osoittaa lopputuloksen olevan tavulleen Biomen formatointi alkuperäisestä tiedostosta. Ei käsin lisättyä skeemaa, tyyppien generointiväitettä tai live-tietokantayhteyttä.
2. **Scroll-regionien semantiikka:** epäsemanttiset div role=region / tabIndex-yhdistelmät yhdistettiin olemassa olevaan nimettyyn `TableRegion`-komponenttiin. Taulukoiden vaakavieritys pysyy alueen sisällä; kanbanin flex-rakenne säilytetään layout=board-variantilla. Selain hoitaa aidosti vieritettävän alueen näppäimistökohdistuksen; vanhaa Safari-käyttäytymistä ei väitetä varmennetuksi. Upload-alue käyttää nimettyä sectionia, ei tekaistua painikeroolia.
3. **Tyypitys:** organisaatiosivun aiemmin tyypittämätön body on eksplisiittinen ReactNode. Ei any-lisäyksiä.
4. **Auth-kontrasti:** kiinteän vaalean kortin ja tumman teeman semanttisten tekstivärien sekoitus korjattiin käyttämällä jo olemassa olevia semanttisia layout-/korttitokeneita. Saavutettavuussääntöjä ei poistettu.
5. **Yhteinen AppShell:** sama komponentti datattomassa foundation-esikatselussa ja autentikoidun työtilan async-layoutissa. Todellinen SSR-käyttäjäkonteksti ja omat aktiiviset organisaatiot, organisaatiovalinta, oma profiili/asetukset/POST-uloskirjautuminen. Sama oikeussuodatettu reittilista sivupalkissa ja komentovalikossa. Keskeneräisten moduulien navigaatiolabel on näkyvästi ”valmistelu”, ei valmis liiketoimintatoiminto.
6. **Pyyntötason 403:** sivun renderöintiin asti viivästetty redirect ei taannut testin odottamaa URL-/HTTP-sopimusta. Olemassa olevien sivuguardien oikeudet tarkistetaan lisäksi proxyssa ennen renderöintiä. `routePermissions` käyttää olemassa olevia Permission-koodeja/dashboard-/raporttirekistereitä. Ei uusia liiketoimintaoikeuksia tai teknisen ylläpitäjän HR-/talousohitusta. Sivujen/tietofunktioiden omat tarkistukset säilyvät.
7. **Testin statusnäyttö:** estotesti edellyttää nyt HTTP 403:a ja estonäkymää, ei pelkkää URL-osoitetta. Alireittitestissä HTTP-vastaus luetaan itsenäisellä saman istunnon requestilla ja renderöity osoite tarkistetaan lisäksi selaimessa. `page.goto()` voi palauttaa nullin jo avoimella reitillä; nullia ei enää sekoiteta palvelimen tilakoodiin. Testiä ei poistettu eikä odotettua oikeusestoa löysennetty.
8. **Fixtuuri:** vain paikallisen protokollatestipalvelun jäsenlukua ja oikeuksien virhetiloja täydennettiin. Oikeus org A:ssa ei siirry automaattisesti org B:hen. Fixtuuri ei ole live-Supabase eikä deployattu auth-bypass.

## Testinäytön tulkinta

Lopullinen regressio sisältää vanhat auth-/workspace-/palautus-/jäsenyysestotestit, 12 moduulien kuvaruutu/teema-smoke-testiä, rekisteröityjen alireittien HTTP- ja selainvarmennuksen sekä kuusi yhteisen kuoren fokus-/oikeus-/valikkotestiä. Build ja testit käyttävät eristettyä loopback-Auth/PostgREST-fixtuuria. Ne eivät todista oikean Supabase Authin, RLS:n, sähköpostien tai tuotannon toimivuutta.

Screenshot-matriisi on 16 moduulireittiä × 6 näyttökokoa × 2 teemaa = 192 PNG-kuvaa. Olemassa olevien moduulisivujen ”Ei saatavilla” / estetty tallennus on hyväksytty vain tämän kuoriregression odotustilaksi, ei moduulin liiketoimintavalmiudeksi.

Lopulliset testimäärät, kuvien eheys/katselmointirajaus, julkaistu commit, CI-run ja täsmällisen previewn varmennus kirjataan PR-kuvaukseen sekä P0/P1-rekisteriin. READY-buildia ei tulkita E2E:n tai live-RLS:n hyväksynnäksi.

## Avoimet rajat

- Vähäisemmän vakavuuden lint-varoitukset, kuten sisäkkäiset ehdolliset lausekkeet ja index-keyt, raportoidaan tarkkoine määrineen. Sääntöjä ei poisteta tai uusia suppressioita lisätä niiden piilottamiseksi.
- Aito eristetty Supabase-ympäristö, täydellinen rooli/toiminto-matriisi, Safari/iOS ja ruudunlukija ovat erillisiä hyväksyntäportteja.
- Alkuperäinen tietokantamigraatiomanifestin ristiriita ei kuulu frontend-korjaukseen. Ei SQL-/tuotantoajon GO-päätöstä.
- Asiakasportaali pysyy 404-estossa. Puuttuvia liiketoimintatyönkulkuja tai liiketoimintasääntöjä ei keksitty CI:n vihertämiseksi.

## Rinnakkaistyön säilyttäminen

QA-head eteni työn aikana `70f8d526a512d53fb8e02c1e7ed4945275151142`-versioon. Se toi neljän oikeusalueen saman istunnon eristys-/perumistestin, auth-validoinnin hiontaa ja workflow-diagnostiikan tarkennuksen. Korjaus sovitettiin tämän päälle. Uusi testi säilytettiin kaikkine oikeusalueineen; estot vaativat todellisen 403-statuksen ja kielletyn navigaation poissaolon. Käyttäjän workflow-muutokset ovat pohjassa, eivät tämän työn julkaisemia workflow-muutoksia.


## Lopullinen paikallinen tulos

Testattu koodicommit **935231dbbebb43bfe28658a0e06fe6ff08c680e2** (70f8d526-pohjan päälle sovitettu; täsmällinen parent on 70f8d526a512d53fb8e02c1e7ed4945275151142). Lopullisessa raporttipäivityksessä muutetaan vain dokumentaatiota; julkaistun koodin vastaavuus tarkistetaan erikseen.

- koko check ja lint **PASS**, 0 virhettä; **61 ei-estävää varoitusta** jää näkyviin, pääosin nested-ternary ja index-key. Sääntötiedosto muuttumaton.
- **28/28** integraatiotestiä **PASS**.
- **39/39 + 1/1 = 40 Playwright-testiä PASS**, mukana rinnakkaistyön neljän oikeusalueen eristys ja saman istunnon oikeuden peruminen. Ei poistettua testitapausta.
- production-build ja `tsc --noEmit` **PASS** Node 26.15.1:llä. Hosted-workflow käyttää Node 22:ta; paikallista ajoa ei sekoiteta siihen.
- Axe: **192 moduuliyhdistelmää + 40 kuori-/valikkoyhdistelmää + 34 auth/workspace/virhesivuyhdistelmää = 266**, 0 rikkomusta testatussa matriisissa. Ei täydellinen WCAG-hyväksyntä.
- viimeisin riippuvuusauditointi: **0 ilmoitettua haavoittuvuutta**, pakettitiedosto ja lockfile muuttumattomat.

### Kuvakaappausartefaktit

Jälkitestin jälkeen hakemistossa on **200 kelvollista PNG:tä**: 12 moduuliryhmää × 16 kuvaa = 192 ja kahdeksan shell-/komentovalikkokuvaa. Jokainen tiedosto dekoodattiin, leveys/korkeus ja ei-tyhjä pikselivaihtelu tarkistettiin sekä SHA-256 kirjattiin ulkoiseen manifestiin. Kaikissa 12 moduuliryhmässä on odotetut 16 kuvaa. Tällä varmennettiin myös, ettei auth-disabled-jälkitesti enää tyhjennä pääsarjan aineistoa.

Kaikista 12 ryhmästä muodostettiin kontaktikuvat. Keskusteluun toimitettiin 1280×800 vaalean ja 360×800 tumman ryhmän koostekuvat otantakatselmointia varten. Tämä on rajattu kuvallinen tarkistus ja koko aineiston eheystarkistus — ei väite jokaisen 200 kuvan jokaisen pikselin tai kaikkien työnkulkujen manuaalisesta hyväksynnästä. Kuvat ovat paikallisesta synteettisestä testifixtuurista, eivät live-asiakastiedoista. Aiemman CI:n alkuperäisiä GitHub-PNG-zippejä ei ladattu hallitulla työkalulla; niitä ei väitetä visuaalisesti tarkastetuiksi. Tuore aineisto tuotettiin uudelleen korjatusta koodista.

### Täydentyneet CI-lokit

Myös rinnakkaispohjan 70f8d526:n kaksi valmistunutta epäonnistunutta ajoa haettiin täydellisinä: job **160435296239** / run **51891980407** (918092 tavua) ja job **160435312903** / run **51891985548** (919011 tavua). Tämän tutkimuksen kuusi täyttä virhelokia kattavat 752a36d-, 075a9d4- ja 70f8d526-pohjat. Lokit säilyvät QA-artefakteina, eivät salaisuuksia mahdollisesti sisältävänä raakana lähdekoodidokumenttina.

### Julkaisutapa ja hyväksyntä

Alkuperäinen erillisen korjaus-PR:n julkaisu pysähtyi turvallisesti uusimman QA-haaran konflikteihin; mitään ei ylikirjoitettu. QA-haaran `d636652` yhdistettiin paikalliseen korjaushaaraan, säilyttäen sen about:blank-/deduplikointiparannuksen ja uudet oikeustestit. Kun remote-head varmistui edelleen samaksi, korjaus voidaan julkaista olemassa olevan PR #12:n päivityksenä ilman forcea. Näin nykyinen QA-haaran push-workflow käynnistyy myös korjatulle commitille. Paikalliset tulokset ja uuden hosted-ajon tila raportoidaan erikseen; valmistumatonta ajoa ei väitetä hyväksytyksi.

## Muutetut tiedostot

- `docs/frontend/GH_OS_FRONTEND_CI_FAILURE_RESOLUTION_V1.md`
- `docs/frontend/GH_OS_FRONTEND_DESIGN_FINAL_QA_V1.md`
- `docs/frontend/P0_P1_FIX_REGISTER_V1.md`
- `playwright.auth.config.ts`
- `scripts/auth-e2e.ts`
- `scripts/foundation-browser-qa.cjs`
- `scripts/mobile-navigation-theme-qa.cjs`
- `src/app/auth/activate/page.tsx`
- `src/app/auth/layout.tsx`
- `src/app/auth/login/page.tsx`
- `src/app/auth/password-field.tsx`
- `src/app/auth/reset-password/page.tsx`
- `src/app/foundation/foundation.css`
- `src/app/foundation/module-icon.tsx`
- `src/app/foundation/workspace-shell.tsx`
- `src/app/portal/[section]/page.tsx`
- `src/app/portal/layout.tsx`
- `src/app/portal/page.tsx`
- `src/app/workspace/academy/[section]/page.tsx`
- `src/app/workspace/accounts/[section]/page.tsx`
- `src/app/workspace/admin/[section]/page.tsx`
- `src/app/workspace/assets/[section]/page.tsx`
- `src/app/workspace/assets/[section]/upload.tsx`
- `src/app/workspace/commercial/[section]/page.tsx`
- `src/app/workspace/commercial/[section]/wizard.tsx`
- `src/app/workspace/crm/[section]/page.tsx`
- `src/app/workspace/dashboard/[id]/page.tsx`
- `src/app/workspace/finance/[section]/page.tsx`
- `src/app/workspace/hr/[section]/calendar.tsx`
- `src/app/workspace/hr/[section]/page.tsx`
- `src/app/workspace/layout.tsx`
- `src/app/workspace/organization/[section]/page.tsx`
- `src/app/workspace/organization/member/[id]/page.tsx`
- `src/app/workspace/page.tsx`
- `src/app/workspace/production/[section]/calendar.tsx`
- `src/app/workspace/production/[section]/page.tsx`
- `src/app/workspace/projects/[section]/page.tsx`
- `src/app/workspace/reports/[section]/page.tsx`
- `src/app/workspace/sales/[section]/page.tsx`
- `src/components/entity/data-table.tsx`
- `src/components/entity/entity-detail.tsx`
- `src/components/entity/entity-drawer.tsx`
- `src/components/entity/entity-form.tsx`
- `src/components/ghoulhouse/app-shell.css`
- `src/components/ghoulhouse/app-shell.tsx`
- `src/components/ghoulhouse/authenticated-shell.tsx`
- `src/components/ghoulhouse/command-menu.tsx`
- `src/components/ghoulhouse/index.ts`
- `src/components/ghoulhouse/module-icon.tsx`
- `src/components/ghoulhouse/patterns.css`
- `src/components/ghoulhouse/patterns.tsx`
- `src/components/ghoulhouse/tokens.css`
- `src/components/ghoulhouse/workspace-controls.tsx`
- `src/components/portal/portal-shell.tsx`
- `src/components/portal/portal-view.tsx`
- `src/lib/accounts/registry.ts`
- `src/lib/assets/registry.ts`
- `src/lib/commercial/registry.ts`
- `src/lib/crm/registry.ts`
- `src/lib/dashboard/access.server.ts`
- `src/lib/dashboard/registry.ts`
- `src/lib/finance/registry.ts`
- `src/lib/hr/registry.ts`
- `src/lib/navigation/access.ts`
- `src/lib/navigation/route-registry.ts`
- `src/lib/navigation/server.ts`
- `src/lib/navigation/visibility.ts`
- `src/lib/portal/registry.ts`
- `src/lib/production/registry.ts`
- `src/lib/projects/registry.ts`
- `src/lib/reporting/registry.ts`
- `src/lib/sales/registry.ts`
- `src/lib/workspace/members.ts`
- `src/proxy.ts`
- `src/types/database.production.generated.ts`
- `tests/auth/fixture.ts`
- `tests/auth/frontend-final.spec.ts`
- `tests/auth/shell.spec.ts`
- `tests/auth/workspace.spec.ts`
- `tests/auth/workspace.test.ts`

Julkaisukerros havaitsi QA-haaran uusimman `d6366520ebbca451afacb4741c53f2b45a296a5a`-commitin. Se yhdistettiin korjaushaaraan; uusia käyttäjän committeja ei korvattu. Alireittitestissä säilytettiin sekä sen tuore navigaatio about:blank-sivun kautta että tämän työn riippumaton HTTP-statusnäyttö. Reitit käydään deduplikoituina läpi, yhtään uniikkia kohdetta poistamatta. Yhdistetty koodi testataan uudelleen ennen julkaisua.
