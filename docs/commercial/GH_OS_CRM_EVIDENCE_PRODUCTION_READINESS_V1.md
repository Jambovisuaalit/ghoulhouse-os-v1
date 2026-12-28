# GH_OS_CRM_EVIDENCE_PRODUCTION_READINESS_V1

> Historiallinen valmisteluraportti. Nykyinen lähdekoodiyhdistelmä ja päivitetyt 7/8/9/10-versiorajat on kuvattu dokumentissa `GH_OS_CRM_EVIDENCE_RELEASE_CONSOLIDATION_V1.md`. Tämän raportin väite tekemättömästä lähdekoodiyhdistelmästä ja vain yhdeksän migraation vertailusta ei enää kuvaa konsolidointihaaraa. Live-estot säilyvät, ellei uutta suoritusnäyttöä ole.

## Päätös ja tarkka laajuus

**NO-GO tuotantoaktivointiin.** Tämä täydennys valmistelee yhden tarkistettavan hyväksyntäpaketin PR #27:ään. Se ei ole lupa ajaa ehdokkaita, rekisteröidä asiakastodisteita, muuttaa rooleja tai julkaista. Ei uutta migraatiota, sovellusominaisuutta tai tietokantaympäristöä. Kanoninen kohde on käyttäjän nimeämä `twrpjexrsicaifnleewa` / `ghoulhouse-os-v1`, ei muu saatavilla oleva integraatio.

Tilat: PASS koskee vain nimettyä suoritusta; BLOCKED tarkoittaa puuttuvaa suoritusvälinettä/tietoa; DECISION_REQUIRED odottaa liiketoiminta-/oikeuspäätöstä. Tekninen yhdistettävyys ei tarkoita tuotantohyväksyntää.

## 1. Tuore GitHub- ja Vercel-näyttö

Tarkistettu 26.12.2026 tämän työn aikana API/CLI-lukupyynnöillä:

| Kohde | Varmennettu tila |
|---|---|
| Tuotanto | `fa43000c6fa666d498499090ffbf1543a90eb90d`, READY, Vercel Authentication `all` |
| PR #26 | Avoin luonnos, `d2336c521e9acffa62714bc40aecabb976254277`, mergeable=true, pohja `release/gh-os-production-finalization-v1` |
| PR #27 | Avoin luonnos, tarkistettu head `6ee92dddccf8720c4770f01652b97d50a8abbb29`, mergeable=true, pohja PR #26:n haara |
| #26/#27 CI | Kaikki käynnistyneet laatu-, application-, catalog-, postgres17- ja RBAC-ajot success; Supabase Preview skipped, ei live-näyttöä |
| PR #28 | Rinnakkainen master data -haara `feature/gh-master-data-standardization-v1`, tarkistettu `a6e621708dd7b9f63291dd70ed0d06acaa8eec37`; EI osa #27:n testattua kokonaisuutta |

**Lopputarkistuksen muutos:** tuotanto ehti tämän työn aikana vaihtua committiin `a6e621708dd7b9f63291dd70ed0d06acaa8eec37` (Vercel `targets.production.meta.githubCommitSha`), suojaus edelleen `all`. Yllä oleva fa43000-rivi on ALKUtarkistus, ei lopullinen tuotantotila. Muutosta ei tehty tässä työssä. Tämä EI todista master data -migraation asennusta. Julkaisu/päälleasennus on STOP, kunnes uusi tuotantokoodi, todellinen ledger/skeema ja #26–27:n yhteinen versio on sovitettu. Työkalu vertaa tarkoituksella vain #27:n katselmoituja 7/8/9-tiloja: master data -objektit raportoidaan poikkeamina, eikä niitä poisteta tai katsota virheiksi automaattisesti. Älä suorita vanhan pohjan `create or replace` -funktioita uuden päälle vain siksi, että vanha CI on vihreä.

Riippuvuus alkuperäisellä pohjalla: release/fa43000 → #26 → #27. #28 perustuu vanhaan seitsemän migraation pohjaan, korvaa `gh_commercial_release`- ja `gh_commercial_offer`-funktiot ja lisää yksityisen aktiivikatalogin. Sen migraation DDL-toisto #27:n yhdeksän version jälkeen onnistui tyhjässä eristetyssä moottorissa ja neljä portti-/sopimusfunktiota säilyi. **Tämä ei hyväksy yhdistettyä liiketoimintaa, olemassa olevan katalogin backfilliä, rinnakkaisuutta tai frontendin yhdistämistä.** #28 ei kuulu tämän paketin tuotantokirjoituksiin.

## 2. Ajettava read-only-esitarkistus

```sh
node scripts/crm-evidence-readiness.mjs /tmp/gh-os-evidence-readiness.sql
npm run test:readiness
```

Generaattori luo vain paikallisen tiedoston (ei ylikirjoita olemassa olevaa). Se ei hyväksy tietokanta-URL:ää, hae avaimia tai muodosta verkkoyhteyttä. Testifixtuuri ja yhdeksän migraatiota suoritetaan vain muisti-PostgreSQL:ssä; fixturea EI ajeta Supabaseen.

Tuloksena syntyvän SQL:n saa suorittaa vain valtuutetulla, erikseen kanoniseksi varmennetulla hallintayhteydellä. Se käyttää `REPEATABLE READ READ ONLY` -transaktiota, 30 s lausumatimeoutia, 2 s lukkotimeoutia ja päättyy ROLLBACKiin. Käytä omaa istuntoa ilman ulompaa transaktiota; virheessä peru transaktio, älä vaihda write-tilaan. Kysely edellyttää Supabasen migraatioledgeria ja nykyistä CRM-perustaa; puuttuvat objektit tai puuttuva kataloginäkyvyys ovat STOP, eivät lupaa asentaa mitään.

Tulokset:
- `schema_migrations`: versio, nimi ja tallennettujen lausumien määrä. Ledgerin olemassaolo EI todista tiedoston tavujen vastaavuutta; tarvittaessa valtuutettu operaattori vertaa sen SQL-lausumat yksityisesti tiedostoihin. Älä tee migration repairia nimen perusteella.
- `gh_os_evidence_schema`: versio, read-only-tila, vastaako rakenne seitsemän version `baseline`a, kahdeksan version `operational`ia tai yhdeksän version `candidate`a; poikkeavat objektien avaimet. Vertailu sisältää sarakkeet/oletukset, FK/CHECK/UNIQUE-rajoitteet, indeksit, RLS, politiikat, triggerien määrittelyt/enable-tila, funktiot/search_path/definer sekä API-roolien funktio-, taulu- ja sarakegrantit. PostgreSQL-version muotoiluerotkin voivat tuottaa poikkeaman: katselmoi, älä korjaa automaattisesti. Public/gh_private-laajennusobjektit rajataan pois, auth-palvelun konfiguraatiota ei väitetä tarkistetuksi.
- `gh_os_evidence_stages`: todelliset vaihe-ID:t/koodit/outcome/active ja siirtymä-ID:t. Ei yritysrivejä.
- `gh_os_stage_reconciliation`: puuttuvat/väärät/ylimääräiset vaiheet ja puuttuvat/odottamattomat siirtymät ehdotettua kuuden opportunity-vaiheen graafia vasten. Tyhjä lista ei ole liiketoimintahyväksyntä.
- `gh_os_role_permissions`: rooli–oikeus-katalogi ilman henkilöitä.
- `gh_os_evidence_capacity`: org-kohtaiset aktiivisten jäsenten, management.write-tarkastajien, management.write+sales.read-varmentajien ja production.read-vastuullisten määrät. Ei käyttäjien ID:itä, nimiä tai sähköposteja. Ei tarkista Auth-tilin estoa/reauthia. Lukumäärä ei nimeä oikeita henkilöitä eikä todista yksittäisen tarjouksen eriyttämistä.

**Live-vertailu BLOCKED:** tämän istunnon välineissä ei ole kanonisen projektin SQL-suoritusta. Uusi Connect-listaus palautti vain eri projektiin liitetyn yhteyden; sen tunnuksia ei haettu. Ei päätellä että käyttäjän muissa istunnoissa ilmoittama yhteys olisi rikki. Lähdetaulujen lukumäärä tai aiempi asennusilmoitus ei korvaa tätä vertailua.

## 3. Vaiheiden sovitus — valmisteltu, ei tuotantoon kirjoitettu

PROSPECT → RESEARCH → QUALIFICATION → APPROVED on #26:n prospektiprosessi. Opportunity-katalogin ehdotus:

| Koodi / outcome | Sallitut lähdöt | Hyväksyntäraja |
|---|---|---|
| approved / open | contacted, lost | yrityksen nykyinen hyväksyntä, vastuu ja kelpoisuus |
| contacted / open | discovery, lost | samat rajat jokaisessa kontaktoinnissa |
| discovery / open | proposal, lost | tarvekartoitus; ennen proposal-siirtoa #27:n tarkka toimitettu tarjousversio |
| proposal / open | won, lost | toimitusnäyttö + sisäinen hyväksyntä; ei yksin asiakkaan hyväksyntä |
| won / won | ei automaattisia lähtöjä | täsmälleen samaan tarjousversioon sidottu riippumattomasti varmennettu asiakkaan hyväksyntä |
| lost / lost | ei automaattisia lähtöjä | oma häviösyyprosessi; ei tietojen poistoa |

HOLD/BLOCKED ovat kelpoisuuksia, eivät vaiheita. #27:n portti tunnistaa proposal/proposal_sent/offer_sent-koodit ja kaikki outcome=won-vaiheet. Muu kaupallinen alias voi jäädä tunnistamatta: **nykyiset ID:t, koodit, aktiivisuus, rivien käyttömäärät sekä tarkka old→new-kartta ovat julkaisuehto**. Preflight ei muuta koodeja, siirrä kauppoja eikä lue niiden sisältöä. Käyttömäärät ja vaikutuslistat luetaan erikseen valtuutetusti tarvittaessa. Vaiheiden uudelleennimeäminen ei saa muuttaa historiallista merkitystä tai hyväksyä vanhoja kauppoja takautuvasti. Vanha rehearsal-tiedosto päättyy ROLLBACKiin eikä ole aktivointikomento.

## 4. Lähdetarkastuksen ja oikeuksien hyväksyttävä menettely

DECISION_REQUIRED, ei itsestään täyttyvä lomake:
1. Nimetty valtuutettu operaattori tarkastaa alkuperäisen muuttumattoman yksityisen dokumentin/provider-tapahtuman: asiakas, hyväksyjän toimivalta, tarjouksen ID/versio, toimitusaika, sisältö, kausi, poikkeamat ja hyväksynnän aika. Hän rekisteröi vain tämän tarkastetun lähteen rajatussa operaattorivaiheessa. Ei julkisia asiakirjoja tai allekirjoituslinkkien tokeneita tietueeseen.
2. Sovellusroolit eivät saa luoda lähteitä (ei source-register-RPC:tä). Operaattoripääsy on todellinen luottamusraja, ei automaattinen aitousvarmennus. Lähdeviite, tyyppi tai tiiviste ei yksin riitä.
3. Eri aktiivinen käyttäjä, jolla on sekä management.write että sales.read, lukee alkuperäisen aineiston ja tekee perustellun verified-tapahtuman. Hän ei saa olla lähdetarkastaja eikä tarjouksen luoja. Johto ei peri myyntioikeutta. Vähintään kaksi soveltuvaa johdon käyttäjää voi olla välttämätön; yksittäisen tarjouksen luoja voi rajata joukkoa lisää.
4. Oikeat profiili-ID:t, aktiivinen org/jäsenyys ja nykyiset oikeudet varmennetaan yksityisessä käyttöoikeuskatselmoinnissa; pelkkää nimeä tai org-omistajuutta ei käytetä valtuutuksena. Ei uusia oikeuksia automaattisesti ehdotetun vastuunjaon perusteella.
5. Virheellinen näyttö mitätöidään append-only revoked-tapahtumalla. Korjaus on uusi superseding-lähde, ei UPDATE/DELETE. Samalla tarkastetaan jo valmistellut luovutukset; aiempi prepared-merkintä ei ole ikuinen toimintalupa.
6. Hyväksy säilytysajat, käsittelyn tarkoitus, tarkastajien pääsy ja rekisteröidyn oikaisu-/poistomenettely ennen henkilötietojen tallentamista append-only-lähteisiin. Ei keksittyä säilytysaikaa tai asiakirjan juridista hyväksyntää.

## 5. Kirjautunut Preview

PR #27:n 6ee92dd-julkaisu oli READY ja suojattu. Tuore branch-kohdistettu `vercel env ls` ei listannut sille ympäristömuuttujia. README/docs/tests/scripts-tarkistus ei löytänyt dokumentoitua live-testitiliä tai turvallista jaettua sovellusistuntoa; testien loopback-fixtuuria ei saa käyttää deployattuna ohituksena.

**BLOCKED:** tämän työn aikana kirjautunutta Preview-E2E:tä ei suoritettu. Tarvitaan hyväksytty haarakonfiguraatio, skeemayhteensopivuus ja käyttäjän turvallisesti avaama sovellusistunto. Ei salasanoja/tokeneita keskusteluun. Tuotantotietokantaan kohdistuvat positiiviset testit tarvitsevat lisäksi täsmällisen kirjoitus-/siivoushyväksynnän; selaimen HTTP-kutsut eivät kuulu SQL:n ulompaan rollback-transaktioon. Suojauksen ohituslinkki ei ole sovelluskirjautuminen.

## 6. Yksi koottu tuotantoaktivointipyyntö — EI VIELÄ SUORITUSKELPOINEN

Hyväksyntä pyydetään yhtenä pakettina vasta, kun hakasulkujen puuttuva näyttö on täytetty. Tämä ei ole pyyntö hyväksyä tuntemattomia rivejä tai kaikkia avoimia PR:iä.

| Suunniteltu toimi | Tarkka raja / ennen hyväksyntää liitettävä näyttö |
|---|---|
| Migraatiot | Vain ledgeristä ja rakennevertailusta todella puuttuvat #26 `20261226183000_crm_operational_activation_v2.sql` (SHA-256 `91bbe53870eae6478187936b6f14f7da10ea0c342b1529d12f84b8eb652cf24c`) ja #27 `20261226190000_crm_proposal_won_evidence_guard_v1.sql` (`86d1f8425648ba2d70c78371f50843bed639122a5322e5ff7e6431c3647b8084`). [Asennetut versiot/objektierot/DB-versio/asennusjärjestys/lukkovaikutus]. Jo asennettua EI ajeta uudelleen. #28 ei sisälly. |
| Vaihekonfiguraatio | [Org-ID, olemassa olevat vaihe-ID:t ja käytössä olevat rivimäärät, jokainen koodeihin/active/outcome/siirtymiin tehtävä INSERT/UPDATE sekä vaikutuslistat]. Ei stage DELETEä, ei vanhojen kauppojen massahyväksyntää. |
| Lähderekisteröinti | [Tarkat tarjouksen/org/yritys/mahdollisuus/versio/source-ID:t, alkuperäisen aineiston tarkastusnäyttö, riippumaton varmentaja, käyttötarkoitus, vanheneminen ja suojattu sijainti]. Vain hyväksytyt rivit ja append-only varmennus-/mitätöintitapahtumat. Ei asiakkaalle lähteviä viestejä. |
| Oikeudet | Ei oletusarvoisia muutoksia. [Todelliset henkilöt ja nykyiset oikeudet, mahdollinen erillinen vähimmäisoikeusdelta hyväksyttäväksi]. Tekninen ylläpito ei saa talous-/HR-/kaupallista hyväksyntää automaattisesti. |
| Preview ja live-E2E | Vain nykyisen Vercel-projektin tarkkaan haaraan kohdistetut nykyiset julkiset Supabase/Auth-origin-asetukset. [Tarkka SHA, origin ja sovellusistunto]. Positiiviset kirjoitukset vasta [nimetyt tietueet, muutoslista, siivous ja auditointijälki]. Ei pääavaimia selaimeen, ei Auth-asetusten muutoksia tässä paketissa. |
| Frontendin julkaisu | [Yksi yhdistetty lopullinen commit, CI/artifactit, native PG17-yhdeksän version concurrency-ajo, live-E2E]. Palautusartefakti lukitaan julkaisuhetken todelliseen tuotantoon: viimeisessä tarkistuksessa a6e6217; fa43000 on aikaisempi tarkistettu versio, ei automaattinen palautuskohde. Ei kaikkien vaiheiden automaattista aktivointia. |
| Rajauksen ulkopuoli | Ei kontaktimassatuontia, hinnaston aktivointia, provisiota, laskuja/maksuja, automaattista tuotannon aloitusta, uusia projekteja/kustannuksia tai PR #28:n hyväksyntää. |

**Paluusuunnitelma:** ennen kirjoituksia varmennetaan palautuspiste ja palautuskokeen näyttö, jäädytetään uusia kaupallisia siirtymiä tarvittaessa hyväksytyllä menettelyllä. Jos uusi skeema on jo asennettu, aiempi frontend ei välttämättä osaa uusia lähdeportteja: paluu vanhaan frontendiin voi estää työn, ei saa avata vanhaa ohituspolkua. Portit ja historia säilytetään, tarvittaessa käyttö rajataan lukutilaan ja korjataan eteenpäin katselmoidulla lisämigraatiolla. Ei todistetaulujen DROPia, tapahtumien poistamista tai politiikkojen heikennystä. Hyväksytyn ledgerin repair/replay ei ole rollback. Operaattorivirhe korjataan uudella lähteellä/mitätöinnillä; jo lähetettyä asiakkaan dokumenttia ei voi teknisesti perua tietokantarollbackilla.

## Lopputilat

| Tehtävä | Tila | Näyttö / seuraava toimi |
|---|---|---|
| 1 PR:t/riippuvuudet | PASS inventaariona / BLOCKED uuteen tuotantopohjaan | #26/#27 erilliset ja mergeable alkuperäisillä pohjillaan; tuotanto vaihtui a6e6217:ään, yhteensovitus ja uudet yhdistelmätestit puuttuvat |
| 2 Live-skeema/ledger | BLOCKED | Generaattori + testit valmisteltu; kanoninen SQL-suoritus ja vertailutulos puuttuvat |
| 3 Tuotantovaiheiden sovitus | BLOCKED live-tilana | Ehdotettu graafi ja poikkeamien read-only-raportti; nykyiset ID:t/vaikutukset ja liiketoimintahyväksyntä puuttuvat |
| 4 Lähdetarkastus/oikeudet | DECISION_REQUIRED | Menettely kuvattu, nykyiset käyttäjäroolit ja lähteet eivät live-varmennettuja |
| 5 Kirjautunut Preview | BLOCKED | Haaran konfiguraatio, sovellusistunto ja uusi live-skeema varmentamatta |
| 6 Koottu hyväksyntäpaketti | PASS valmisteluna | Yllä yksi rajattu pyyntö; ei lopullista tuotantohyväksyntää eikä lupaa täyttämättömiin riveihin |

Testitulokset tarkalle julkaistulle SHA:lle kirjataan PR:n päivitykseen. Aiemmat 6ee92dd:n 26 evidenssi-/yritystestiä, 48 auth-testiä, 786 SQL-regressiota ja paikalliset selaintulokset ovat historiallista näyttöä, kunnes ne ajetaan uudelleen. Uusien scriptien omat ajot eivät ole live- tai selaintestejä.
