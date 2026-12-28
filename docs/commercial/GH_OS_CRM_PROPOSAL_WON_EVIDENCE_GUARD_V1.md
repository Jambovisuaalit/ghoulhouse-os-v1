# GH_OS_CRM_PROPOSAL_WON_EVIDENCE_GUARD_V1

Kanoninen repo Jambovisuaalit/ghoulhouse-os-v1; Supabase twrpjexrsicaifnleewa; Vercel ghoulhouse-os-v1; ghoulhouse.app. Haara `feat/crm-proposal-won-evidence-guard-v1`, pohja PR #26 / d2336c521e9acffa62714bc40aecabb976254277. Ei tuotantomigraatioita, tuotantodataa tai tuotantojulkaisua.

## Varmennettu lähtötilanne ja rajaus

GitHubista PR #26 on avoin luonnos, head d2336c5, mergeable=true, mergeable_state=unstable (kesken oleva application-CI), pohja release/gh-os-production-finalization-v1 / fa43000. Etä-main on e6b33d9, ei nykyinen tuotantokoodi. Ei yhdistetty PR:ää tai siirretty pohjia; tämä työ on jatko #26:n päälle, ei uusi rinnakkainen CRM.

Lähdekoodin skeemainventaario: nykyinen commercial_offers on muuttumaton versioitu master, commercial_offer_approvals on sisäinen hyväksyntä, commercial_contract_drafts on allekirjoittamaton luonnos. crm_sales_records/discovery sisältää tarvekartoituksen. company_events tallentaa vaihe-/toimintohistoriaa. Aiemmassa skeemassa ei ole tarjouksen toimitus- tai asiakkaan hyväksyntänäyttöä eikä voimaantulon/ennakkoehtojen varmennusta. Vanha handoff_request oli vain pending eikä voi toimia näiden todisteena.

**Live-skeeman riippumaton auditointi on BLOCKED**: tämän istunnon välineissä ei ole kohteen SQL-suoritusta. Aiempi käyttäjän vahvistus nykyisistä tuotantotauluista/migraatioista ei ole uusi objektivertailu. Uusi suunnittelu perustuu olemassa olevaan PR-skeemaan ja testitietokannan katalogiin; jos live-objektit poikkeavat, STOP ennen migraatiohyväksyntää. Ei oletettu yhteyden puuttuvan muista istunnoista tai käytetty toisen projektin integraatiota.

## Seitsemän erillistä tapahtumaa ja raportointikäsitteet

| Tapahtuma / käsite | Auktoritatiivinen tieto | Ei todista |
|---|---|---|
| Sisäinen tarjoushyväksyntä / tarjouskanta | commercial_offer_approvals + tarkka offer-versio | toimitusta, asiakkaan hyväksyntää, tuloa tai maksua |
| Tarjouksen toimittaminen | rekisteröity delivery-lähde + riippumaton verified-tapahtuma | asiakkaan hyväksyntää tai allekirjoitusta |
| Asiakkaan tarjoushyväksyntä / voitettu sopimuskanta | customer_acceptance-lähde tarkalle versiolle, varmennus ilman revokaatiota | laskutuksen alkua, voimaantuloa, maksettua laskua, kirjanpidollista liikevaihtoa |
| Sopimuksen muodostaminen | nykyinen commercial_contract_drafts, hyväksytyn tarjouksen snapshot | asiakkaan allekirjoitusta tai voimaantuloa; edelleen luonnos |
| Sopimuksen voimaantulo / aktiivinen kuukausilaskutus | erillinen contract_effective-lähde; laskutuksen aktiivisuus tarvitsee lisäksi oman oikean laskutuslähteen | laskutettua myyntiä tai suoritusta; tässä ei aktivoida laskutusta |
| Laskutus / laskutettu myynti | ei uutta laskutusjärjestelmää tässä työssä | maksusuoritusta tai automaattisesti kirjattavaa liikevaihtoa |
| Maksu / toteutuneet maksusuoritukset | ei uutta maksu-/pankki-integraatiota tässä työssä | sopimuksen kaikkia velvoitteita tai kirjanpidollista jaksotusta |
| Kirjanpidollinen liikevaihto | hyväksytty kirjanpidon lähde ja jaksotus, puuttuu | ei lasketa WON-, tarjous- tai handoff-rivistä |

Raportointiin ei lisätty keksittyjä euroja/aktiivista MRR:ää, provisiota tai maksuja. Käyttöliittymä kertoo erottelun. Ennakkoehtojen `not_required` on ehdon tarkistustulos, **ei maksu**. Nykyinen myynnin työpöytä näyttää vain rajatun arvion, ei todettua liikevaihtoa.

## Lähteen luottamusraja — pelkkä lomake ei todista mitään

Uusi `commercial_evidence_sources` on muuttumaton lähderekisteri. Sovelluksen authenticated/anon/service_role-rooleilla **ei ole INSERT/UPDATE/DELETE-oikeutta eikä lähderekisteröinti-RPC:tä**. Käyttäjä ei voi lomakkeella valita tyyppiä tai kirjoittaa URL:ää ja saada hyväksyntälupaa. Tyypin/URL:n/tiivisteen tarkistussyntaksi ei ole näyttö sisällön aitoudesta.

Lähteen saa rekisteröidä erillisessä, nimenomaisesti valtuutetussa operaattorin työvaiheessa vasta **alkuperäisen, kyseisen asiakkaan ja version asiakirjan/provider-tapahtuman todellisen tarkastuksen jälkeen**. Tallennetaan dokumentin immutable/private-lähdeviite, SHA-256-tiiviste (käyttäen vakiotyökalua, ei omaa allekirjoitusalgoritmia), sisällön tarkastaja ja aika, asiakashenkilön nimi/asema, tapahtuma-aika ja todisteen käyttötarkoitus. Ei signed-linkkejä/tokeneita tai raakoja sähköpostiketjuja auditointilokiin. Tiiviste ei yksin ole allekirjoituksen validointi.

**Automaattista provider-/sähköisen allekirjoituksen autentikointiliitintä ei ole toteutettu.** Manuaalinen lähteen autenttisuuden, hyväksyjän toimivallan, dokumentin sisällön ja ketjun tarkastus on operaattorin luottamusraja, ei tämän PR:n todentama oikeudellinen johtopäätös. Sisäinen API-verifier on toinen aktiivinen management.write+sales.read-käyttäjä; ei tarjouksen luoja tai lähdetarkastaja. Hän tarkistaa alkuperäisen lähteen ja vahvistaa nimenomaisen perustelun. Näytön muutos on uusi lähde supersedes_id:llä tai revoked-tapahtuma. Alkuperäistä nimeä/asemaa/sisältöä/versiota ei voi muokata edes historian korjaamiseksi UPDATElla.

Muu erikseen hyväksytty todistetyyppi sekä kaupalliset poikkeamat vaativat erillisen hyväksyntäviitteen, lähteen operaattoritarkastuksen ja riippumattoman varmennuksen. Tätä viitettä ei voi syöttää tavallisella sovelluslähteen luontilomakkeella, koska sellaista ei ole. Ennen live-käyttöä on nimettävä tarkastajat ja hyväksyttävä menettely. **BLOCKED** ilman oikeaa lähdettä ja tätä operointisopimusta. Ei automaattista itsevakuutusta.

## Tietomalli ja eheys

Uusi ajamaton `20261226190000_crm_proposal_won_evidence_guard_v1.sql`, PR #26:n lisämigraation jälkeen. Ei aiempien tiedostojen muokkausta.

- `commercial_evidence_sources`: UUID, org/company/opportunity/offer-ID ja tarjousversio, samaan yritykseen kuuluva contact-ID, purpose, evidence_type, hyväksyjän nimi/asema, occurred_at, source_ref/content_sha256, inspected_by/at, expires_at, palvelusisältö ja kausi, poikkeamahyväksyntä, optional contract_draft_id, supersedes_id. Composite-FK:t/triggerit varmistavat saman orgin/yrityksen/mahdollisuuden/tarjousversion. Sopimusvoimaantulon lähteessä service_start_at; ennakkoehtojen lähteessä eksplisiittinen condition_result (satisfied/not_required/not_satisfied). Ei vanhenemisen oletuspäivämäärää.
- `commercial_evidence_events`: append-only verified/revoked, lähde-ID, org, todellinen auth.uid-verifier, perustelu ja palvelinaika. Ei klientin valitsemaa verifier-ID:tä. Sama tapahtuma idempotentti, revokoitua lähdettä ei voi elvyttää verified-uusinnalla. Varmennuksen tehneen käyttäjän nykyinen aktiivinen management-oikeus tarkistetaan portissa.
- `commercial_handoffs`: idempotentti org/opportunity-kohtainen valmistelutapahtuma, tarkka offer/draft, asiakkaan hyväksyntä-, voimaantulo- ja ennakkoehtolähteet, aloitusaika, aktiivinen tuotantovastuullinen ja actor/aika; tila aina prepared_not_started. Ei automaattista projektia, julkaisua, laskua tai viestiä.
- Kaikki 3 taulua RLS päällä, SELECT rajattu sales.read; API-kirjoitus vain rajatuilla tapahtuma-/luovutus-RPC:illä. Ei hard delete/update; vähimmäisoikeudet, ei uusia henkilörooleja. Lähteissä on henkilötietoa, joten säilytys-/poisto-/toimivaltamenettely tarvitsee päätöksen ennen liveä.
- Lähde/event-varmennus ja luovutus serialisoituvat mahdollisuusrivilukolla. Samaa lukkoa käyttää version muodostus ja nykyinen hyväksyntä. Sovelluslukijan point-in-time-portti ei korvaa DB-triggeriä tallennuksessa. Natiivi PG17 concurrency/deadlock pitää vielä testata; PGlite serialisoi pyynnöt.

## PROPOSAL-portti

Nykyinen yrityksen/review'n revisio ja gh_crm_ready, latest tarjousversio, sisäinen hyväksyntä, julkaistun katalogin FK, tallennetun palvelu-/hinta-/ALV-/ehtosnapshotin olemassaolo, yrityksen tunnistettu yhteyshenkilö, dokumentoitu tarvekartoitus ja operaattorin tarkastama/riippumattomasti varmennettu toimitusnäyttö kausineen/sisältöineen. Toimittamattoman tarjouksen sisäinen hyväksyntä ei avaa porttia.

Myyntivaiheiden tarkastus koskee koodia proposal/proposal_sent/offer_sent. Operaattorin pitää sovittaa nykyiset live-vaihekoodit tähän ennen aktivointia; mielivaltaista muuta vaihekonfiguraatiota ei oleteta näiksi. Outcome='won' tarkistetaan kaikille vaihekoodeille. Sovelluskäyttäjä ei voi muokata vaihekatalogia.

## WON-portti

PROPOSAL-näyttö + täsmälleen uusimpaan hyväksyttyyn offer-versioon sidottu voimassa oleva customer_acceptance. Hyväksynnän aika ei saa edeltää toimitusta; palvelusisältö ja kausi vastaavat toimituksen näyttöä. Todistetyypit: electronic_signature, signed_document, written_acceptance tai other_authorized erillisellä hyväksyntäviitteellä. Revoked/expired/superseded-lähde, uudempi tarjousversio tai varmennuksen oikeuden peruminen sulkee portin. Uuden version luominen vaatii uudet toimitus-/hyväksyntänäytöt.

UI piilottaa PROPOSAL/WON-siirtymät ilman porttia; serveri tarkistaa RPC:n ennen UPDATEa; DB-triggeri tarkistaa jokaisen INSERT/UPDATEn myös suorasta RESTistä. INSERT suoraan kaupalliseen loppuvaiheeseen estyy. Jo aikaisemmin WON-rivillä ollut tila säilyy historiassa, vaikka näyttö mitätöidään: seuraavat kirjoitukset/luovutus eivät onnistu vanhalla näytöllä. Revokaatio on tapahtuma, ei salainen historian peruutus.

## Sopimus ja luovutus

Nykyinen `gh_commercial_contract` säilyy samana master-poluna ja luo yhä luonnoksen; lisämigraatio sallii sen myös evidenced-WON-vaiheessa alkuperäisten version/approval/eligibility/snapshot-idempotenssirajojen lisäksi. Asiakas voi hyväksyä tarjouksen ennen sopimusluonnosta, tai allekirjoitettu dokumentti voi jo olla lähteenä. Kumpaakaan järjestystä ei sekoiteta sopimuksen voimaantuloon.

`gh_commercial_handoff` vaatii evidenced-WON, lukitun hyväksytyn offer-version ja siihen sidotun tallennetun sopimusluonnoksen; separate verified contract_effective, exact start_at ja prepayment_check satisfied/not_required; aktiivinen tuotantovastuullinen jolla production.read, org aktiivinen ja luovuttajalla management.write+sales.read. Uusinta palauttaa saman ID:n vain täsmälleen samoilla ehdoilla; eri evidenssi/aloitus/owner ei hiljaisesti palauta onnistumista. Mitätöity näyttö hylätään myös uusinnassa. Ei automaattista tuotannon käynnistämistä tulevalla tai vanhalla päivämäärällä. Aiempi pending `gh_sales_record/handoff_request` ei avaa uutta polkua, vaan uuden pending-rivin luonti estetään ohjaamalla tähän RPC:hen. Vanha historia säilyy.

## Testimatriisi

`tests/company/evidence-guard.test.ts` sisältää vaadittujen 12 regression kattavuuden. Todisteiden lähteet rekisteröidään **vain paikallisen operaattorifixtuurin** kautta; tämä ei ole oikean asiakkaan asiakirjan tarkastus. Käyttäjä-/ulkopuolisen pääsy testataan authenticated-roolilla ja suoralla SDK/REST-polulla oikean testitietokannan rajoihin.

1. WON ilman näyttöä: direct SQL UPDATE/INSERT estot.
2. Sisäinen hyväksyntä yksin: gate false / siirto estyy.
3. Uusi offer v2 ei kelpuuta v1 hyväksyntää/toimitusta; eksplisiittinen väärä offer_version hylätään.
4. Foreign org-source/verifier/read estetään.
5. Revokaatio sulkee portin ja estää uudelleenvarmennuksen/luovutuksen.
6. Ei oikeutta omaava/väärän orgin verifier ja offer-luoja/lähdetarkastaja eivät voi itsenäisesti varmentaa.
7. Suora REST/SDK-vaihepäivitys hylätään DB:ssä; evidence API:n CSRF ja suorien tauluinsertien estot.
8. Delivery puuttuu tai discovery puuttuu: PROPOSAL estyy.
9. Offer-version ja lähde-/eventhistorian UPDATE/DELETE estetään.
10. Luovutuksen uusinta sama ID, yksi tapahtuma; väärä start/owner ja täyttymätön ennakkoehto estetään.
11. WON/handoff ei sisällä tai muodosta lasku-/maksu-/tuloriviä; handoff prepared_not_started ja UI:n käsitteet erilliset.
12. Growth Pilotin net 75000×3=225000 senttiä, esimerkkiverolla 2550 basis points ALV=57375, yhteensä 282375. Ei veron/hinnaston aktivointia eikä provisiosääntöjä.

Lisäksi kaupallinen selainketju käyttää aitoja sovelluksen lomakkeita ja eristettyä SQL-tallennusta: tarjous/PDF → riippumaton internal review → erillinen synthetic source inspection/verification → UI PROPOSAL → UI WON → sopimusluonnos/PDF. Ei asiakassähköposteja. Auth/REST on protokollafixtuuri, ei live-Supabase.

Lopulliset suoritustulokset ja tarkka SHA kirjataan PR:ään valmistuneista testeistä; FAIL/puuttuvaa ajoa ei muunnetta PASSiksi. TypeScript tuotetaan testitietokannan 36-table-katalogista eikä väitetä tuotannon snapshotiksi. Tyyppigeneraattoriin lisättiin olemassa olevan timestamptz-RPC-argumentin string-mappaus, ei käsin kirjoitettuja generoitavia tyyppejä.

## Julkaisuportit / hyväksynnät

**PASS** vain suoritettujen lähdekoodi-/eristettyjen testien laajuudessa. **BLOCKED** live-skeema-/SQL-/provider-integraatio ja lähteiden oikea autenttisuus/tarkastuskäytäntö. **NOT_STARTED** allekirjoitusproviderin automaattinen webhook/sertifikaattivarmennus, oikea laskutus/maksu-/kirjanpitointegraatio ja tuotannon automaattikäynnistys. Koko operatiivisen aktivoinnin **NO-GO** kunnes nämä nimettyä laajuutta koskevat ehdot, nykyiset vaihe-ID-kartat, lähde- ja henkilötietojen käytännöt, roolikartta ja ajamaton lisämigraatio hyväksytään erikseen.

Ei lopullista tuotantolupaa pyydetä tuntemattomille riveille. Tarkka migraatiohash + lähdemenettelyn ja verifier-valtuuksien hyväksyntä, asennettujen versioiden tarkistus ja natiivi concurrency tarvitaan ennen uutta migraatiota. Palautus: tarvittaessa aikaisempi yhteensopiva frontend; uusia todiste-/auditointitauluja ei DROPata eikä revokaatiota poisteta. Portteja ei avata käsin käyttöongelman kiertämiseksi; korjaus uutena lähde-/eventversiona tai erikseen hyväksyttynä forward-migraationa.
