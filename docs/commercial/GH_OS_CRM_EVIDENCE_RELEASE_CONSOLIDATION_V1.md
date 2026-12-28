# GH_OS_CRM_EVIDENCE_RELEASE_CONSOLIDATION_V1

## Julkaisuehdokas, ei tuotantoaktivointi

Pohja on tarkistettu tuotantocommit `a6e621708dd7b9f63291dd70ed0d06acaa8eec37`, PR #28 / `feature/gh-master-data-standardization-v1`. Siihen yhdistettiin paikallisella Git-mergellä PR #27 `78d9f08a8c1360824db04f1fa6bbf8912ff7e395`, joka sisältää PR #26:n `d2336c521e9acffa62714bc40aecabb976254277`. Yhteinen kantacommit on fa43000. Uusi erillinen haara on `release/crm-evidence-consolidation-v1`. Alkuperäisiä haaroja/PR:iä, etä-mainia tai tuotantoa ei muutettu.

Kanoniset kohteet säilyvät: Jambovisuaalit/ghoulhouse-os-v1, twrpjexrsicaifnleewa, Vercel ghoulhouse-os-v1. Ei uusia projekteja tai kustannuksia. Tämä dokumentti korvaa vanhojen readiness-raporttien väitteen, että lähdekoodin yhdistäminen uuteen pohjaan olisi vielä tekemättä. Live-vertailua se ei korvaa.

## Ratkaistut ristiriidat ja säilytetyt suojaukset

- Migraatiomanifestissa säilytettiin kaikkien kymmenen SQL-tiedoston alkuperäiset nimet ja SHA-256:t. Aiemmin julkaistuja tiedostoja EI nimetä uudelleen, muokata tai suoriteta uudestaan.
- TypeScript-tyypit generoitiin yhdistetyn eristetyn PostgreSQL-katalogin 36 public-taulusta. Yksityinen aktiivihinnastotaulu on lisäksi gh_private-skeemassa eikä API-master.
- Tietokantageneraattori säilyttää sekä master data -SQL-testit että uuden timestamptz-RPC-argumenttityypin. Ei käsin korjattuja generoituja tyyppejä.
- PR #28:n `gh_private.commercial_active_catalogs`, katalogin julkaisuvalidointi sekä `gh_commercial_release`/`gh_commercial_offer`-tietokantafunktiot säilyvät. Hintaversio voi vain edetä; vanhaa versiota ei voi aktivoida uudelleen. Uusi tarjous käyttää aktiivista hyväksyttyä hinnastoa; vanhan request-ID:n uusinta palauttaa vanhan muuttumattoman tarjouksen ilman uudelleenhinnoittelua.
- PR #28:n käyttöliittymän aktiiviversiorajaus säilyy muuttumattomana. Tietokantasuojauksia ei korvata lomaketarkistuksilla.
- PR #26:n kontaktituonti, tutkimus-/kelpoisuusvaiheet ja tarvekartoitus sekä PR #27:n PROPOSAL/WON-portit, muuttumattomat näyttötapahtumat ja ehdollinen `prepared_not_started`-luovutus säilyvät. Sisäinen hyväksyntä, toimitus, asiakkaan hyväksyntä, sopimus, lasku ja maksu ovat erillisiä.
- Alkuperäiset .github-workflowt ja lockfile ovat täsmälleen tuotantopohjan versiot. Ei laadunvarmistussääntöjen heikennystä tai hyväksyttyjen hintojen/henkilöiden seedausta.

## Kaksi asennusjärjestystä — kriittinen ero

Puhtaan testikannan aikajärjestys: yhteinen seitsemän migraation perusta → #26 (183000) → #27 (190000) → master data (191113).

Nykyisen tuotantopohjan päivitystesti: seitsemän yhteistä → master data (191113) → vain puuttuvat #26 (183000) ja #27 (190000). Numerollisesti aikaisemmat ehdokkaat eivät siis ole lupa ajaa uutta täyttä ketjua tuotantoon. Supabasen oletus-push voi kieltäytyä vanhempien aikaleimojen väliinlisäyksestä; älä käytä yleistä include-all/repair/reset-komentoa tämän kiertämiseksi. Valtuutettu operaattori valmistelee erikseen ledgeriin ja tiedostohasheihin perustuvan tarkan delta-ajon.

Testit osoittavat molempien järjestysten päätyvän samaan katalogirakenteeseen ja API-oikeuksiin. Tuotanto-ensin-päivityksessä synteettiset yritykset, kontaktit, tarjoukset, hinnastojulkaisut, hyväksynnät, sopimusluonnokset, historiarivit ja aktiivihinnasto säilyvät. Prospektin uusi workflow_stage saa oletuksen PROSPECT; vanhoja hyväksyntöjä ei nosteta automaattisesti uuteen operatiiviseen tilaan. Uudet tuonti-/evidenssitaulut jäävät tyhjiksi.

Tämä on eristetty päivitystesti, EI tuotannon taulujen/ledgerin lukutulos. Tuotannossa asennettuja versioita tai master data -migraation asennusta ei päätellä pelkästä frontendin commitista.

## Uudet yhdistelmätestit

1. `tests/commercial/consolidation.test.ts`: tuotanto-ensin-päivitys olemassa olevilla synteettisillä dokumenteilla; jokaisen vanhan public-taulun rivien säilyminen (vain uuden PROSPECT-kentän eksplisiittinen lisäys), aktiivihinnaston säilyminen, hintaa valvovien kahden RPC:n määrittelyjen täsmällinen säilyminen ja DDL-katalogin vastaavuus puhtaaseen ketjuun.
2. `tests/company/evidence-guard.test.ts`: erikseen kummallakin järjestyksellä uusi hinnasto syrjäyttää vanhan, vanhan reaktivointi ja uuden tarjouksen muodostus vanhalla hinnalla estyvät, suora aktiiviosoittimen päivitys estyy. Vanha tarjoussnapshot säilyy ja voi edetä PROPOSAL/WON-vaiheisiin VAIN omalla erikseen varmennetulla toimitus-/asiakashyväksyntänäytöllään. Hinnaston aktivointi ei ole asiakkaan hyväksyntä; mitätöinti sulkee WON-portin.
3. Readiness-työkalu tunnistaa nyt myös master-data-tuotantorakenteen sekä yhdistetyn kymmenen version ehdokkaan. Seitsemän readiness-testiä säilyttää 7/8/9-osatilojen tarkistuksen ja read-only-/henkilötietorajat. Uusi komento ei hyväksy verkkotietokannan osoitetta.
4. Kaikki aiemmat hinnasto-, tarjous-, evidenssi-, CSV-, RLS-/RBAC- ja auth-regressiot sekä kaupalliset ja CRM-selainpolut ajetaan yhdistetylle versiolle. Tarkat lopulliset suoritustulokset ja julkaistu commit kirjataan PR:ään, ei oleteta passiksi ennen valmistumista.

Testikehityksessä korjattiin ESM-testimoduulin lataus sekä alkuperäisen synteettisen upgrade-fixtuurin ajankohta: fixture kuuluu ennen Revenue Engine -backfilliä. Tietokannan käyttöoikeuksia tai tarjouksen kelpoisuusrajaa ei muutettu testin avaamiseksi. Historiavertailu tarkistaa uuden PROSPECT-oletuksen erikseen eikä hylkää odotettua sarakelisäystä vahingossa tai jätä vanhoja arvoja vertaamatta.

## Tarkka jäljellä oleva tuotantoportti

**GO yhdistetyn lähdekoodin katselmointiin; NO-GO tuotantoon.** Puuttuvat:
- Nykyisen Supabase-skeeman, funktionmäärittelyjen ja migration ledgerin valtuutettu read-only-vertailu. Tässä istunnossa ei ole kohteen SQL-suoritusvälinettä. Älä käytä toisen projektin hallintayhteyttä.
- Natiivin PostgreSQL:n nykyisen kokonaisketjun rinnakkaisuuskoe: katalogin julkaisu ↔ uuden version tarjous, version vaihto ↔ asiakkaan hyväksyntä, revokaatio ↔ vaihe-/luovutuspäivitys. PGlite-sarjoitus ei todista näitä.
- Oikeiden myyntivaihe-ID:iden ja koodien sovitus. proposal/proposal_sent/offer_sent ja outcome=won-portit eivät oikeuta olettamaan mielivaltaisia aliasnimiä suojatuiksi.
- Alkuperäisten yksityisten lähteiden tarkastusmenettelyn, riippumattomien nykyisten varmentajien oikeuksien ja henkilötietojen säilytyksen hyväksyntä. Operaattorin lähderekisteröinti ei ole automaattinen allekirjoituksen aitousvalidointi.
- Suojatun Previewn haarakonfiguraatio ja oikean sovelluskäyttäjän hyväksymistesti. Repo dokumentoi vain paikallisia fixtuureja; niitä ei julkaista ohituksiksi. READY ei tarkoita kirjautuneen työnkulun hyväksyntää. Tuotantotietokantaan kohdistuvat HTTP-kirjoitukset tarvitsevat erillisen täsmällisen luvan; ulompi SQL-rollback ei peru niitä.

## Yksi julkaisu-/migraatiohyväksyntäpaketti

Kun yllä oleva näyttö on saatavissa, hyväksytetään yhdessä: täsmällinen yhdistetty SHA + CI-artifactit, asennetut ledger-versiot ja funktiovertailu, vain puuttuvien #26/#27-versioiden delta niiden nykyisillä tiivisteillä, nykyiset org-/vaihe-ID:t ja erikseen hyväksytyt konfiguraatiomuutokset, tarvittavat tarkat lähde-/varmennustietueet, Preview-/käyttäjävarmennuksen muutoslista sekä nimetty frontendin julkaisu.

Ei oikeuksien automaattista myöntämistä, hinnaston/Growth Pilotin/provisioiden aktivointia, tuotannon tiedontuontia tai tuotantoprojektin käynnistystä tässä työssä. Kaikki markkinointikiellot ja aiemmat suojat säilyvät. Yksityiskohtainen lähde- ja aktivointimenettely on aiemmassa readiness-dokumentissa; sen vanhan tuotantopohjan STOP-merkintä korvataan tällä lähdekoodiyhdistelmällä, ei ohiteta live-portteja.

Palautus: nimetään julkaisuhetkellä oikea nykyinen tuotantoartefakti (lähtötarkistuksessa a6e6217), varmennetaan palautuspiste ja skeemayhteensopivuus. Jos uudet portit ovat jo asennettu, aiempi UI voi estää työskentelyn: käytä tarvittaessa hyväksyttyä lukutilaa ja eteenpäin korjaavaa muutosta. Ei evidenssi-/auditointitaulujen poistoa, RLS:n heikennystä, lähteen uudelleenvarmennusta revokaation kiertämiseksi tai master data -migraation uudelleenajoa.

## Follow-up hardening (candidate only)
Add `20261226195734_crm_evidence_catalog_term_binding_v1.sql` after the ten inherited versions. Exact Growth Pilot term must match immutable snapshot; current offer/decision aliases covered in UI/server/DB without renaming stage IDs. Keep all existing consolidation tests and expand native CI chain. No production migration or role/config write.
