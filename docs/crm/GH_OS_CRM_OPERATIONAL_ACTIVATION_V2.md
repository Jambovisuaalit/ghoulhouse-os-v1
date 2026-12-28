# GH_OS_CRM_OPERATIONAL_ACTIVATION_V2

26.12.2026. Kohde Jambovisuaalit/ghoulhouse-os-v1; Supabase twrpjexrsicaifnleewa; Vercel ghoulhouse-os-v1; ghoulhouse.app.
**Kokonaisuus EI ole operatiivisesti aktivoitu tuotantoon.** Tämä on testattava toteutusehdokas erillisessä haarassa, ei raporttina tehty aktivointi.

## Varmennettu lähtötilanne

Vercelin project/production-metadata: `fa43000c6fa666d498499090ffbf1543a90eb90d`, lähde `release/gh-os-production-finalization-v1`, Vercel Authentication `all`. GitHubClone(refresh main) palautti etä-mainiksi `e6b33d97bff7659ea63179b5e31bd8fe43f91276`; paikallinen aiempi main-klooni sisälsi lisäksi julkaisemattoman 04dff234-commitin, jota ei käsitellä etä-mainina. Tuotannon toimivaa koodia ei korvata vanhalla mainilla. `feat/crm-operational-activation-v2` perustuu fa43000:aan, PR kohdistuu nykyiseen release-haaraan, ei suoraan tuotanto-mainiin. Konsolidointi mainiin ja tuotantojulkaisu tarvitsevat nimetyn hyväksynnän, eikä niitä tehty.

Käytettävissä olevien Connect-yhteyksien listaus: vain toiseen sovellukseen liitetty Supabase-yhteys. Ei Google Drive-, CRM-aineisto- tai tähän kohteeseen liitettyä SQL-työkalua. Se ei osoita, ettei aineistoja tai hallittua yhteyttä olisi toisessa istunnossa. Väärän projektin tunnusta ei haettu/käytetty. Ei yleistä henkilötietojen tiedostohakua muista projekteista. Repositorion dokumenteissa mainitaan vanhoja tuonteja ja historiallinen tietokantatilanne; niitä ei tulkita tämän päivän kontaktiaineistoksi. Repossa ei havaittu CSV/XLSX-tuontiaineistoa. Henkilötietoja ei lisätty julkiseen repositorioon.

## Toteutus ja tehtäväkohtainen tila

Tila koskee vain rivin nimettyä väitettä. PASS edellyttää PR:n lopullista testilokia; osan toteutus ei tarkoita koko numerokohdan valmistumista. Lopulliset SHA/PR/Preview/testimäärät kirjataan PR:ään ajojen valmistuttua.

| Tunniste | Muutos ja tiedostot | Näyttö / riski | Tila |
|---|---|---|---|
| INF-01 | Nykytila edellä, lähdekoodi nykyisestä tuotannosta | Vercel API + GitHubClone; etä-main jäljessä, ei yhdistetty tuotantoa | PASS |
| PIPE-01 | Prospektin PROSPECT/RESEARCH/QUALIFICATION/APPROVED erillinen workflow_stage; serveri-RPC, triggeri ja company_events-historia. `src/lib/crm/operational.ts`, `crm/operations/*`, lisämigraatio | Testit sekvenssille, skip-estolle, hyväksyjän oikeudelle, puuttuvalle näytölle, org-rajoille. APPROVED ei korvaa gh_crm_ready-kyselyä. Nykyiset hyväksynnät eivät muutu automaattisesti uusiin vaiheisiin. | PASS |
| PIPE-02 | Kuusi hyväksynnän jälkeistä vaihetta nykyisiin sales_pipeline_stages/transition-rakenteisiin, yhdeksän vaiheen kokonaiskartta; ei rinnakkaista myyntiputkea. `supabase/candidates/GH_OS_CRM_OPERATIONAL_V2_PIPELINE.sql` | Ehdotus/rehearsal päättyy ROLLBACKiin, vaatii tarkan aktiivisen orgin ja kieltäytyy olemassa olevan konfiguraation ylikirjoituksesta. Testattu eristettynä. Ehdotettu eteneminen approved→contacted→discovery→proposal→won, lost-haarat erikseen. Paluut ja WON/LOST-uudelleenavaus eivät ole automaattisesti sallittuja. | PASS |
| PIPE-03 | Nykyinen opportunity-update tarkistaa sallitun reunan myös palvelimella ennen DB-päivitystä; alkuperäinen triggeri tarkistaa uudelleen. `crm/revenue/save/route.ts` | Olemassa olevat markkinointikielto-, ajantasainen review-, vastuuhenkilö-, ICP- ja org-rajat säilyvät. HOLD=seuranta/ei yhteydenottoa; BLOCKED vastaa pysyvää ESTO-kieltoa, ei pipelinevaihe. Kelpoisuussääntöjä ei poistettu. | PASS |
| IMP-01 | Käytettävissä olevien hyväksyttyjen aineistolähteiden kartoitus | Ei Drive-/sisäistä CRM-lukuyhteyttä; aineistohaku/alkuperän hyväksyntä ei onnistunut. Ei pyydetä turhaan samaa aineistoa uudelleen tai kopioida henkilötietoja GitHubiin. | BLOCKED |
| IMP-02 | CSV-syöttö/tiedoston luku, dry-run, normalisointi, Y-tunnuslinkki, konfliktit, vahvistus, historia. `contact-import/*`, `src/lib/crm/contact-import.ts`, jaettu parseCsvRows | Kuivaharjoittelu ei kirjoita kontaktirekisteriin mutta tallentaa erän suojattuun staging-tauluun samassa tietokannassa. UTF-8 10k tavua/50 riviä; ei uutta ympäristöä. | PASS |
| IMP-03 | Idempotentit preview/commit-RPC:t ja append-only tuontitapahtumat; 3 uutta RLS-taulua yhteensä tässä migraatiossa | Request-ID sidottu actor+org+aineistoon; eri aineistolla samaa request-ID:tä ei voi käyttää. Commit laskee yritysliitokset/dedupin uudelleen. Yksikin epäselvä rivi estää koko erän kontaktikirjoitukset; ei osittaisia onnistumisia. Vain saman actorin omat erät näkyvät/myönnettävissä. | PASS |
| IMP-04 | Oikeiden lähdekontaktien tuonti | Lähde, organisaatio, nykyiset rivit ja suoritusyhteys varmentamatta; tuotantoon ei kirjoitettu kontakteja. | BLOCKED |
| OWN-01 | Ehdotettu hallinta/hyväksyntä, tutkimus ja myynti | Ei profiilien yksilöintiä pelkällä nimellä, ei oikeuksien muutoksia tai automaattista vastuuttamista. Tarvitaan oikeat profiili-ID:t, aktiiviset jäsenyydet ja nykyisten oikeuksien tarkistus kohdeyhteydellä. | BLOCKED |
| ICP-01 | Nykyinen ensimmäisen kohderyhmän ICP säilytetty | Remontointi, Uusimaa, 2–10 hlö, >3000€, tunnistettu päättäjä ovat jo generoitu 100 pisteen malli; viisi uusinta lähdevarmennusta ja review sekä historia/estot vaaditaan. LVI/sähkö ei muutu automaattisesti remodeling-koodiksi. Ei merkitty vanhoja prospekteja kelpoisiksi. | PASS |
| GP-01 | Growth Pilot v1 julkaisematon määrittely ja näkyvä hyväksyntälista `src/lib/crm/operational.ts` + operations-näkymä | 750€/kk ilman ALV:tä, 3kk/2250€ veroton minimi, käyttäjän nimeämät sisältö/maksu/jatkoehdot. Ei julkaistua katalogia, verokantaa, provisiota/alennusta tai hinnastoseediä. | PASS |
| GP-02 | ALV:n ja ehtojen lähdevarmennus / julkaisu | Verohallinnon julkinen lähde tukee 25,5% yleistä markkinointipalveluveroa. Yhtiön verovelvollisuus/myyntimaa/soveltuvuus ja hyväksytyt sisäiset kaupalliset dokumentit puuttuvat; 12 sisällön kanavakohtainen tulkinta tarvitsee hyväksynnän. `ALV 0 %` tulkittu verottomaksi hinnaksi, ei palvelun verovapaudeksi. | BLOCKED |
| SALE-01 | Henkilökohtainen jono, yritys/kontaktikortti, kontaktointihistoria, seuraavat toimet ja määräaikaiset tehtävät | Hyödynnetty olemassa olevaa toteutusta; ei rinnakkaista rekisteriä. Muistutusvalikko lukee avoimet tehtävät, ei uusia ulkoisia viestejä. | PASS |
| SALE-02 | Tarvekartoituksen rajatut 5 kenttää, tallennus ja luku `sales-record/*`, `src/lib/crm/sales-record.ts`, crm_sales_records | Vain oma, aktiivinen ja kelpoinen mahdollisuus; DB + serveri. Sallitut kentät poimitaan, ei arbitrary JSON:n näyttöä/audit-PII:tä. Ei CRM:n researchin korvausta. | PASS |
| SALE-03 | LOST-kaupan syyluokittelu | budget/timing/no_need/competitor/no_response/other + pakollinen perustelu, append-only. Ei automaattista vaihesiirtoa, ei hyväksymättömien massahäviöiden kirjausta. Luokittelu on toteutusehdotus migraation hyväksyntään. | PASS |
| SALE-04 | WON-kaupan ehdollinen luovutuspyyntö | Vain oma won-vaihe, nykyiset sales.update+management.write ja samaan mahdollisuuteen liittyvä sopimusluonnos; uusinta sama pyyntö palauttaa saman ID:n. Ei automaattisesti luotua tuotantoprojektia. Tila pending_acceptance_verification. | PASS |
| SALE-05 | Tarjousgeneraattori/hinnat/versiointi/sisäinen hyväksyntä/PDF/sopimusluonnos | Nykyinen PR #22–25:n toteutus hyödynnetty, hyväksyttyjä versioita ei muokata. Asiakkaan hyväksymän/allekirjoitetun sopimuksen prosessia ei toteutettu aiemminkaan eikä sitä väitetä sisäiseksi hyväksynnäksi. | PASS |
| KPI-01 | Nykyinen myynnin KPI: kontaktoitava oma jono, omat tehtävät, arvioitu kuukausimyynti | Ei tekaistua toteutunutta myyntiä, MRR:ää tai allekirjoituksia. Ei uusia liiketoimintasääntöjä tai ulkoisia tietolähteitä. | PASS |
| QA-01 | Tyypit, lint, build, unit/integration ja E2E | Ajot ja tarkka julkaistu SHA PR:ssä; fixtuurituloksia ei tulkita live-Supabase-/SMTP-/oikean käyttäjän näytöksi. | BLOCKED |
| LIVE-01 | Migraation/konfiguraation/kontaktien/vastuiden/hinnaston tuotantoaktivointi | Ei kohteen SQL-suoritusta eikä lopullista tuotantolupaa, aineistoa tai käyttäjien varmennusta. Ei tuotantodataa/migraatioita/ympäristömuuttujia/rooleja muutettu. | BLOCKED |

### Erikseen toteuttamatta

| Tunniste | Puuttuva työ | Tila |
|---|---|---|
| SALE-06 | Asiakkaan varsinainen hyväksyntä/allekirjoitus ja hyväksytyn sopimuksen todentava elinkaari (sisäinen tarjoushyväksyntä ei korvaa tätä) | NOT_STARTED |
| SALE-07 | Automaattisen tuotantoprojektin/asiakkuuden perustaminen valmiista luovutuksesta (tässä vain pending-pyyntö) | NOT_STARTED |
| QA-02 | Natiivin PostgreSQL 17:n rinnakkaisten kontaktikirjoitusten deadlock-/race-koe ja aidon PostgRESTin uusi RPC-ketju | NOT_STARTED |
| DATA-01 | Ulkoisen Y-tunnus-/yritysidentiteettivarmennuksen itsenäinen integraatio; nykyinen checksum/rekisteririvi ei todista sitä | NOT_STARTED |

PASS-taulukon toteutusrivit koskevat eristettyä koodia/testiä. Kaikkien uusien polkujen live-aktivointi on LIVE-01:n mukaan BLOCKED. Merkkijono APPROVED ei itsessään myönnä kontaktointioikeutta.

## Tietomalli ja henkilötietosuoja

- `crm_companies`/`crm_contacts` pysyvät ensisijaisina. Tuonti ei luo toista yhteyshenkilörekisteriä; crm_contact_imports on oman actorin rajattu käsittelyerä ja raportti, ei operatiivinen vaihtoehtoinen master.
- Uusi versioitu `20261226183000_crm_operational_activation_v2.sql` on ajamaton ehdokas. Lisää 3 taulua (crm_contact_imports/events, crm_sales_records), prospektin workflow_stage-kentän, RLS:n ja rajatut RPC/triggerit; nykyisiä 8. versiota edeltäviä SQL-tavuja ei muuteta.
- Dry-run jättää lähdeaineiston/raportin käsittelyerään; vain actorin nykyiset sales.read/create-oikeudet antavat lukupääsyn. Valmis erä ei ole henkilötietojen säilytysaikahyväksyntä. **Tuontierien säilytys/poisto ja käyttäjän poistopyyntöpolku tarvitsevat päätöksen ennen tuotantoaktivointia.** Tässä ei keksitä säilytyspäiviä, auto-poisteta dataa tai anneta clienti-DDL/DML-hallintaa.
- Nimi tai domain ei yhdistä yritystä. Vain nykyisen orgin olemassa oleva validi Y-tunnus; tarkistussumma todistaa muodon, ei viranomaisvarmennusta/ICP:tä. Tuntematon tai virheellinen Y-tunnus jää tarkastukseen. Yrityksen luominen tapahtuu erikseen vanhalla suojatulla polulla.
- Email normalisoituu trim+lowercase, puhelimesta poistetaan esitysmuotoilu mutta maata ei arvata. Suomalainen 040 ja +35840 eivät siis muutu automaattisesti samaksi; manuaalinen tarkastus tarvittaessa. Nimi ei yksin riitä yhteyshenkilön yhdistämiseen. Epäselvät/saman yhteystiedon eri yritykset/nimet menevät tarkastukseen, ei siirretä yhteystietoa väärään yhtiöön. Olemassa olevaa titlea/nimeä/estotietoa ei korvata tuonnissa.
- Koko erä lukitaan ja dedup ratkaistaan uudelleen commitissa; org-rivilukko serialisoi tuonnit sekä samaa triggeriä käyttävät kontaktikirjoitukset. PGlite on serialisoitu testimoottori, ei näyttö natiivin PostgreSQL:n kuormitus-/deadlock-/race-testeistä. Ne kuuluvat seuraavaan hyväksyntäporttiin.
- Tuontihistoria ei anna myyntihyväksyntää, lisää rooleja tai ohita kieltoja. company_events säilyttää vain tapahtuman metadatan, ei tuontiaineistoa/tarvekartoituksen tekstejä.

## Soveltuminen nykyiseen myyntiprosessiin

Tutkimusvaiheiden kenttä on lisätty nykyiseen prospektiin. Se ei ole rinnakkainen mahdollisuusvaihe eikä uusi kontaktointilupa. Vanha `gh_crm_ready` pysyy auktoritatiivisena: nykyistä APPROVED-lippua ei lueta sen korvikkeena, vaan jokainen yhteydenotto/opportunity/commercial-operaatio tarkistaa alkuperäiset ajantasaiset ehdot. Aiemmin hyväksyttyjä rivejä ei automaattisesti siirretä uuteen workflow_stageen. Niiden takautuva migrointi ja historian tulkinta tarvitsee erillisen datahyväksynnän.

Hallinta/tutkimus/myynti-oikeuksia ei päätellä työroolista. Nykyisen prospect_update-RLS:n vuoksi workflow-stagea muuttaa vain nykyinen omistaja sales.update-oikeudella; APPROVED lisäksi management.write. Jonkun muun omistaman tutkimuksen johdon review tehdään nykyisellä prospektin review-polulla, ei suoran UI-painikkeen ohituksena. Tämän soveltuvuus ehdotettuun henkilötyönjakoon pitää hyväksyä/varmentaa — RLS:ää ei laajenneta nimien perusteella.

Epäselvän tuontierän korjaus tehdään uudella korjatulla dry-runilla. Tässä ei ole rivikohtaista vapaata company_id-overridea tai automaattista fuzzy-mergeä. Hyväksytyt lähteet ja niiden oikeusperuste tarvitaan ennen oikeiden kontaktien siirtoa. Google Drive -tunnuksia tai raakaa henkilötietoaineistoa ei pyydetä chattiin eikä julkiseen PR:ään.

## Lähteet

- Nykyinen tuotantocommit ja Vercel-projektin metadata luettu 26.12.2026; Supabase ref käyttäjän lukitsema, ei tällä ajolla riippumattomasti luettu SQL-kohde.
- Nykyiset `supabase/migrations/20261226040118_*`, `20261226041224_*`, `20261226083000_*` ja `20261226111500_*` määrittävät käytetyn masterin, RLS:n, review/eligibilityn ja kaupallisen versionoinnin. Tuotantotilaa ei päätellä vain tiedostoista.
- Käyttäjän GH_OS_CRM_OPERATIONAL_ACTIVATION_V2 määrittely = ehdotettu prosessi, vastuunjako, kohderyhmä ja kaupalliset ehdot. Ulkoista hyväksyttyä kaupallista lähdedokumenttia ei ole luettu; vanhat repo-ohjeet sisältävät esikatseluoletuksia, eivät itsenäistä hyväksyntää.
- Verohallinto: https://www.vero.fi/yritykset-ja-yhteisot/verot-ja-maksut/arvonlisaverotus/toimialakohtaista-tietoa/bloggaamisen-arvonlisaverotu/ (luettu 26.12.2026; mainonta/markkinointi yleisesti 25,5%). Tämä ei yksin vahvista GhoulHouse Oy:n ALV-asemaa tai kaikkia asiakaskohtaisia verotilanteita.

## Julkaisu ja seuraava P0

Koodiehdokas erillisessä `feat/crm-operational-activation-v2`-haarassa nykyisen release/tuotantokoodin päälle; ei vanhan mainin korvausta tai suoraa tuotantojulkaisua. Preview voidaan rakentaa suojattuna, mutta uudet polut jäävät fail-closed-tilaan ilman hyväksytysti asennettua uutta skeemaa; migraatiota ei ajeta Previewn takia tuotantoon. Tarvittavat Vercel-muutokset erillisellä Planilla, ei Auth-protectionin heikennystä.

**Seuraava P0:** uuden migraation ja oikeiden lähteiden/vastuiden tarkastus nykyisessä kohteessa toimivan hallitun SQL-yhteyden kautta, natiivin PostgreSQL 17:n rinnakkaisuus-/PostgREST-testit ja nimetty tuotantoaktivoinnin hyväksyntä. Älä aktivoi Growth Pilotia vain tämän luonnoksen perusteella. Asiakkaan hyväksynnän/allekirjoituksen sopimusmalli sekä tuotantoprojektin varsinainen luovutus ovat yhä erillisiä puuttuvia työnkulkuja.

## Tarkka muutostiedostoluettelo

- `docs/crm/GH_OS_CRM_OPERATIONAL_ACTIVATION_V2.md`
- `package.json`
- `src/app/workspace/crm/[section]/page.tsx`
- `src/app/workspace/crm/contact-import/csv-input.tsx`
- `src/app/workspace/crm/contact-import/page.tsx`
- `src/app/workspace/crm/contact-import/save/route.ts`
- `src/app/workspace/crm/operations/page.tsx`
- `src/app/workspace/crm/operations/save/route.ts`
- `src/app/workspace/crm/revenue/save/route.ts`
- `src/app/workspace/crm/sales-record/page.tsx`
- `src/app/workspace/crm/sales-record/save/route.ts`
- `src/lib/crm/contact-import.ts`
- `src/lib/crm/operational.ts`
- `src/lib/crm/production.ts`
- `src/lib/crm/registry.ts`
- `src/lib/crm/sales-record.ts`
- `src/types/database.generated.ts`
- `supabase/candidates/GH_OS_CRM_OPERATIONAL_V2_PIPELINE.sql`
- `supabase/migration-manifest.json`
- `supabase/migrations/20261226183000_crm_operational_activation_v2.sql`
- `tests/company/database.ts`
- `tests/company/operational.test.ts`
- `tests/company/workflow.spec.ts`
