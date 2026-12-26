# P0/P1-korjausrekisteri V1

Tämä rekisteri erottaa ohjelmistovirheen, puuttuvan tuotantohyväksynnän ja ERP-tuotteen keskeneräisyyden. Vakavuus ei itsessään todista tietoturvaloukkausta. Historiallisten suunnitteludokumenttien P0/P1-otsikoita ei kuitata suljetuiksi pelkällä vihreällä buildilla.

## CI-korjausten seuranta

| Tunniste | Prioriteetti | Löydös | Korjaus / todennusportti | Tila |
|---|---|---|---|---|
| CI-01 | P1 | QA-head 075a9d4: 113 Biome-check- ja 27 lint-virhettä | Muotoilu/importit, yhteinen TableRegion ja semantiikka, eksplisiittinen ReactNode; kaikki säännöt säilyvät | Paikallinen check/lint PASS; lopullinen hosted-portti kirjataan PR:ään |
| AUTH-01 | P1 | Kirjautumisen dark/light-kontrastivirhe, axe color-contrast | Semanttiset olemassa olevat layout-/korttivärit; sama saavutettavuustesti säilyy | Paikallinen regressio PASS; hosted-portti kirjataan PR:ään |
| AUTH-02 | P1 | Renderöintivaiheen oikeusredirect ei takaa HTTP 403 -sopimusta | Samat sivuoikeudet proxyssa + sivukohtaiset guardit; testi vaatii HTTP 403:n ja estonäkymän | Paikallinen regressio; kaikki moduulien perumis-/virhetilat viimeisessä sarjassa |
| SHELL-01 | P1 | Autentikoidun layoutin ja esikatselun kuoret erilliset | PR #11:n yhteinen AppShell sovitettu QA-headin päälle; oikeusperustainen reittiprojektio ja todelliset jäsenyydet | Erillinen shell-fokus-/valikko-/oikeussarja; ei live-Supabase-hyväksyntää |
| QA-01 | P1 | Alireittitestin null page.goto-vastaus tulkittiin puuttuvaksi HTTP 200:ksi | Samalla istunnolla erillinen HTTP-statuspyyntö + selainreitin varmennus | Regressiossa, yhtään alireittiä ei poistettu |
| QA-02 | P1 | Onnistuneen pääsarjan jälkitesti voi tyhjentää PNG-tulokset | Auth-disabled-ajo omaan `test-results/auth-disabled`-hakemistoon; shell-kuvat myös artefaktihakemistoon | Lopullinen ajo ja kuvien eheys/määrä varmennettava |

Näiden rivien lopullinen commit/run ja tulokset täydennetään vain toteutuneesta näytöstä. Paikallista protokollafixtuuria ei merkitä live-hyväksynnäksi.

## Avoimet tuotteen ja käyttöönoton portit

| Tunniste | Prioriteetti | Tila | Miksi avoin / sulkemisehto |
|---|---|---|---|
| PROD-01 | P0-tuoteportti | BLOCKED | Alkuperäinen ”13 moduulia on vain esikatselukortteja” ei ole kokonaan ratkaistu: nyt on erillisiä valmistelureittejä, mutta todelliset ERP-tallennus-/päätös-/toimitustyönkulut puuttuvat. Sulkeminen vaatii hyväksytyt vaatimukset ja aidot päästä päähän -prosessit, ei tämän CI-korjauksen hyväksymistä. |
| SEC-01 | P0-käyttöönottoportti | BLOCKED | Aitoa eristettyä Supabase Auth/PostgREST/RLS-ketjua ja tuotantoympäristön valtuutuksia ei ole tässä varmennettu. Tämä on puuttuva hyväksyntänäyttö, ei todennettu tietovuoto. Vaatii hyväksytyn testiympäristön, rooli-/tenant-matriisin ja erillisen tuotantoluvan. |
| NAV-01 | historiallinen P0 | PARTIAL | Aiempi staattinen navigaatio korvataan oikeusperustaisella työtilalistalla; tekniselle ylläpitäjälle ei anneta HR-/talousohitusta. Paikallinen näyttö ei sulje yllä olevaa live-porttia. Dataton `/foundation` säilyy tarkoituksellisesti erillisenä esikatseluna. |
| UX-01 | P1-tuoteportti | DECISION_REQUIRED | Globaali liiketoimintatietojen haku, ilmoitukset ja käyttöoikeuskohtainen pikaluonti tarvitsevat aidot tietolähteet ja prosessisäännöt. Näkymähaku/komentovalikko ei täytä tätä vaatimusta. |
| QA-03 | P1 | BLOCKED | Safari/iOS, manuaalinen ruudunlukija, täydellinen jokaisen roolin/toiminnon kattavuus ja live-testit puuttuvat. Axe ja kuvaruutu-smoke eivät korvaa näitä. |
| DB-01 | P1-käyttöönottoportti | BLOCKED | Migraatioiden manifesti/nimiristiriita aiemmasta pohjasta. Ei SQL-muutosta tai tuotantoajoa tässä frontend-tehtävässä. |

**Tuotanto NO-GO säilyy**, vaikka tämän rajatun CI-korjauksen portit muuttuisivat vihreiksi. P0-tuoteportteja ei suljeta osittaisella UI-/placeholder-toteutuksella. Asiakasportaali pysyy HTTP 404 -estossa.


## Commit-kohtainen todennus

Koodicommit **935231dbbebb43bfe28658a0e06fe6ff08c680e2**: 28 integraatiotestiä, 40 Playwright-testiä, build, typecheck ja koko repon lint/check **PASS**. CI-01, AUTH-01, AUTH-02, SHELL-01 ja QA-01 ovat **korjattu ja varmennettu paikallisesti**, mutta eivät tämän tiedon perusteella hosted-/live-hyväksyttyjä.

QA-02 on **PASS paikallisesti**: pääsarjan 192 moduulikuvaa ja kahdeksan kuorikuvaa ovat tallella disabled-jälkitestin jälkeen; 200/200 PNG:tä dekoodautuu ja on ei-tyhjä. Kuudessa koossa ja kahdessa teemassa tehty moduuliregressio sekä kuoren oma matriisi läpäisevät. Kuvallinen otanta rajataan raportissa kahteen kontaktikuvaan; täydellistä manuaalista visual sign-offia ei väitetä.

61 ei-estävää lint-varoitusta säilyy. PROD-01, SEC-01, NAV-01:n live-osuus, UX-01, QA-03 ja DB-01 **eivät sulkeudu** tämän CI-korjauksen perusteella. **GO katselmointiin, NO-GO tuotantoon**. Uusimman QA-headin turvallinen yhteensovitus mahdollistaa PR #12:n päivityksen ilman forcea. Sen käynnistämän uuden hosted-ajon tulos kirjataan PR-kuvaukseen vasta valmistuttua.
