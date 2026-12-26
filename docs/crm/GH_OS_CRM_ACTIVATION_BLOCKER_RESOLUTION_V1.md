# GH_OS_CRM_ACTIVATION_BLOCKER_RESOLUTION_V1

26.12.2026. Jatko PR #26 / `6c0bc6c`. Ei tuotantoaktivointia. Kanoninen kohde: twrpjexrsicaifnleewa / ghoulhouse-os-v1 / ghoulhouse.app. Julkaisuversio luettu uudelleen Vercelistä: fa43000c6fa666d498499090ffbf1543a90eb90d; Authentication all. Tämä ei toista aiempaa hyväksyntää uutena live-testinä.

## P0.1 — infrastruktuuri

**PASS**: nykyinen tuotantoviite, kohdeprojekti ja suojaus luettu. GitHubin PR #26 -head verrattu paikalliseen pohjaan ennen muutoksia. Ei aiemman NO-GO-raportin perusteella tehtyä infrastruktuuripäätelmää.

**BLOCKED tässä istunnossa**: käytettävissä oleva Connect-listaus tarjoaa vain toisen sovelluksen Supabase-yhteyden. Ei Gmail-/Google Drive -lukutyökalua tai kanonisen kohteen SQL-suoritusta. Ei käytetty väärän projektin tunnuksia, yritetty kirjautua toisena käyttäjänä tai käsitelty publishable-avainta hallintatunnuksena. Tämä ei kiistä toisessa istunnossa toimivaa SQL-yhteyttä. Lisä-Vercel-oikeus ei itsessään luo puuttuvaa lähde- tai SQL-työkalua.

Seuraava: olemassa olevan kanonisen Supabase- ja hyväksyttyjen aineistolähteiden pääsy toimeenpanevalle istunnolle. Ei uusia projekteja eikä salaisuuksia keskusteluun.

## P0.2 — aineistolähteiden palauttaminen

**BLOCKED**. Yhtään alla olevaa aineistoa ei väitetä löydetyksi tai yhdistetyksi. Käyttäjän ilmoittamat tavoitemäärät eivät ole lähdeinventaarion laskettuja rivejä.

| Aineisto | Sijainti / omistaja / muokkausaika | Rakenne / duplikaatit | Seuraava haku |
|---|---|---|---|
| Master-prospektit (~600 yritystä) | Tuntematon | Tuntematon | Luvallinen Drive/Gmail/CRM-haku: prospekti, master, yritysrekisteri; kirjaa tiedoston pysyvä ID ja versio |
| Historiallinen myyntiputki | Tuntematon | Tuntematon | Myyntiputki, pipeline, tarjous; tunnista viimeisin operatiivinen versio, ei vain viimeksi avattu tiedosto |
| Tutkimusjono (76) | Tuntematon | Tuntematon | Tutkimusjono, research; vertaa olemassa olevien intake-rivien alkuperään |
| Yhteyshenkilöt | Tuntematon | Tuntematon | Kontakti/yhteyshenkilö; Y-tunnus/company link, email/puhelin, suostumus/kiellot ja lähde |
| Asiakashistoria | Tuntematon | Tuntematon | Asiakkuudet/sopimus; oikeat historiat, ei myyntiarviota asiakkuutena |
| Markkinointikiellot | Tuntematon | Tuntematon | Estolista/opt-out; voimassa oleva kielto voittaa ristiriitaisen positiivisen lähteen |
| Tarjoukset/keskustelut | Tuntematon | Tuntematon | Tarjous/sopimus/myyntiketjut; lue vain hyväksytyn käyttötarkoituksen mukaiset ketjut |

Historiallinen `docs/database/REVENUE_ENGINE_DATABASE_V1.md` mainitsee aiempia intake-lukuja ja lähdejonoja. Se on **historiallinen dokumentti**, ei uusi live-inventaario eikä vahvistus siitä, että 76 tutkimusriviä vastaisivat 76 suppression-lähderiviä. Samankokoisia jonoja ei yhdistetä lukumäärän perusteella.

### Turvallinen yhdistely, kun lähteet saadaan luettua

1. Kirjaa lähteen ID/sijainti, omistaja, hyväksytty käyttötarkoitus, versio/muokkausaika ja kenttäkartta. Liitä lähdeviite jokaiseen tietoon; älä tuo koko sähköpostilaatikkoa.
2. Säilytä alkuperä erillään operatiivisesta masterista. Yritysliitos vain normalisoidulla, tarkistussummaltaan validilla ja lähteestä varmennetulla Y-tunnuksella nykyiseen orgiin. Nimi/domain on tarkastusehdotus, ei automaattinen liitos.
3. Vertaa historialliset asiakkuudet, yhteydenotot ja kiellot ennen hyväksyntää. Päällekkäiset kontaktit/ristiriitaiset yritysliitokset tarkastukseen. Puhelimen maata ei arvata. Kiellon puuttuminen yhdestä aineistosta ei todista yhteydenottolupaa.
4. Käytä PR #26:n kuivaharjoittelua vain hyväksytyssä kohteessa. **Nykyinen dry-run-RPC tallentaa käsittelyerän tietokantaan**, vaikka se ei luo kontakteja. Koska tämän tehtävän raja on ei tuotantokirjoituksia, sitä EI ajeta tuotannossa dry-run-nimelläkään.
5. Tässä lisätty `prepareActivationQueue` on puhdas **muistissa ajettava esivalmistelutarkistin**. Se ei kirjoita SQL:ää eikä myönnä käyttöoikeutta. Se tarkistaa varmennus-DTO:iden täydellisyyttä; vain luotettu oikea lähdeajo saa tuottaa DTO:t. Se ei lue lähteitä eikä voi todistaa itse ilmoitettujen totuusarvojen oikeellisuutta.

**Yhdistetty oikea tuontiaineisto ja sen dry run: BLOCKED, ei suoritettu**. Tyhjän/synteettisen syötteen yksikkötestiä ei raportoida oikean aineiston kuivaharjoitteluna. Oikeita henkilötietoja ei kirjoiteta julkiseen GitHubiin tai tähän raporttiin.

## P0.3 — vaihekohtainen prosessisopimus (valmisteltu, ei aktivoitu)

**PASS määrittelyehdokkaana**. Nykyinen prospekti + mahdollisuusmalli säilyy. Prospektivaiheet PROSPECT/RESEARCH/QUALIFICATION/APPROVED, aktiivisen mahdollisuuden vaiheet APPROVED/CONTACTED/DISCOVERY/PROPOSAL/WON/LOST. APPROVED on liittymäkohta, ei kaksi erillistä yritystietuetta. Nykyiset sallitut siirtymät tarkistetaan palvelimella ja tietokannassa; ei tilasiirtoa pelkällä UI-kortin siirrolla.

| Vaihe | Sisääntulokriteerit | Pakolliset tiedot | Sallitut seuraavat vaiheet | Vastuurooli (ei käyttäjä-/roolimyöntö) | Poistumiskriteeri | Auditointinäyttö |
|---|---|---|---|---|---|---|
| PROSPECT | Lähdehavainto tunnistettu nykyiseen organisaatioon, ei outreach-lupaa | lähde-ID, yritys-/intake-viite, nykyinen vastuukonteksti | RESEARCH | tutkimus | tunnistus aloitetaan ja lähde kirjattu | actor/org/tietue/alkutila/aika |
| RESEARCH | Lähteeseen jäljitettävä prospekti | tunnistetut yritystiedot, päätöksentekijälähde, ICP-kriteerien lähteet ja avoimet puutteet | QUALIFICATION | tutkimus | kaikki tarvittavat kriteerit käsiteltävissä; tuntematonta ei vahvisteta | lähde- ja kriteerihavainnot sekä vaihesiirto |
| QUALIFICATION | tutkimusnäyttö saatavilla | validi ja varmennettu Y-tunnus, 5 ICP-varmennusta, päätöksentekijä/yhteystiedot, historia/asiakkuus/kiellot, aktiivinen myyntivastuullinen | APPROVED tai RESEARCH | tutkimus valmistelee, hallinta hyväksyy | ajantasainen myyntihyväksyntä ja sama yritysrevisio | review perusteluineen, tarkistukset, lähdeversiot ja siirto |
| APPROVED | kaikki nykyiset kelpoisuus- ja review-ehdot toteutuvat | aktiivinen myyntiomistaja, seuraava toimenpide, ajantasainen hyväksyntä ja estotarkistus | CONTACTED tai LOST; tutkimusmerkintä takaisin RESEARCH jos näyttö muuttuu | myynti | todellinen sallittu yhteydenotto tai dokumentoitu häviö | toteutunut yhteydenotto tai palautus/häviösyy, before/after |
| CONTACTED | sallittu yhteydenotto kirjattu; kelpoisuus tarkistettu toimintahetkellä | kanava, aika, asiallinen tapahtumamuistio, seuraava toimi/määräaika | DISCOVERY tai LOST | myynti | tarvekartoitus sovittu/tehty tai häviö | contact_history + muutoshistoria |
| DISCOVERY | tarvekartoitus asiakkaan kanssa | nykytilanne, tarve, budjetti tai tuntematon selkeästi kirjattuna, päätöksentekijä, aikataulu, seuraava toimi | PROPOSAL tai LOST | myynti | hinnastoon sopiva rajattu tarve ja tarjouksen valmistelukelpoisuus | append-only tarvekartoitus ja vaihesiirto |
| PROPOSAL | hyväksytystä hinnastoversiosta tallennettu tarjous | muuttumaton tarjousversio, hinta/ALV/ehdot, vastuullinen, PDF ja seuraava toimi | WON tai LOST | myynti, kaupallinen hyväksyjä erillisenä | dokumentoitu lopputulos; sisäinen hyväksyntä ei tarkoita asiakkaan hyväksyntää | tarjous/hash/versio, riippumaton sisäinen hyväksyntä, lopputuloksen lähde |
| WON | luotettava asiakkaan kaupallinen hyväksyntänäyttö | lähde hyväksynnästä, hyväksytty tarjoussisältö, asiakas- ja luovutustiedot | ei automaattista uudelleenavausta | kaupallinen hallinta + myynti | tuotanto voi vastaanottaa sovitun toimituksen erillisessä työnkulussa | hyväksyntä ja luovutus; ei allekirjoitusta/asiakkuutta oletuksena |
| LOST | dokumentoitu toteutunut häviö | syyluokka, perustelu, viimeisin tila, mahdollinen kontaktointikielto säilyy | ei automaattista uudelleenavausta | myynti | häviöhistoria säilytetty, tuleva yhteydenotto arvioidaan erikseen | syy, actor/aika, before/after |

**Sopimus vs toteutus:** nykyinen DB:n WON-vaihe ei vielä pakota asiakkaan hyväksyntäobjektia, eikä PROPOSAL-siirto sido itseään lähetystodisteeseen. Tarjous on sisäisesti hyväksyttävä ja sopimus on luonnos; automaattista sähköpostia tai allekirjoitusta ei ole. Nämä ovat **FAIL suhteessa yllä olevan koko prosessin tekniseen loppuunvalvontaan**, eivät lupa täyttää puuttuvia hyväksyntöjä käsin. PR #26:n pending-luovutuspyyntö ei korvaa puutetta. Koottu aktivointi ei sisällä WON- tai juridisen hyväksynnän massatäyttöä.

### HOLD ja BLOCKED

- HOLD = ei aktiivista kontaktointia, keskeneräinen historia/kelpoisuus/tarkastus; ei myyntivaihe.
- BLOCKED = estävä kielto (nykyinen ESTO/suppression). Säilyy voimassa vaiheesta riippumatta. Tuonti tai kortin vaihe ei poista sitä.
- UNKNOWN / EPÄSELVÄ = ei vielä hyväksytty. Myyntijono edellyttää CLEAR/nykyistä gh_crm_ready-tulosta; ei arvattua tietoa.
- Uusi lähde, muuttunut yritysrevisio tai vanhentunut varmennus estää esivalmistelun. Lopullinen toiminta tarkistaa alkuperäiset DB-ehdot uudelleen.

## P0.4 — vastuunjaon varmennus

**BLOCKED live-varmennuksen osalta**. Käyttäjän nimeämä hallinta-/tutkimus-/myyntijako säilyy operatiivisena ehdotuksena. Public-repo käyttää roolinimiä, ei henkilöihin hardkoodattuja oikeuksia.

Varmennettavat nykytilat: yksikäsitteinen Auth/profiili-ID, aktiivinen org-jäsenyys, nykyiset sales.read/create/update ja management.write-oikeudet vain tarvittavissa tehtävissä; researchin ja myynnin välisen omistajuuden siirron yhteensopivuus nykyisen owner-only RLS:n kanssa. Ei uusia oikeuksia tämän tehtävän perusteella. Hallinta voi tehdä review'n nykyisellä polulla, mutta toisen käyttäjän omistamaa prospektia ei voi muokata laajentamalla RLS:ää huomaamatta.

Seuraava: varmennettu jäsenyys/oikeusmetadata olemassa olevasta kohteesta ja nimettyjen vastuiden sitominen siihen turvallisessa operointiyhteydessä. Ei salasanoja chattiin, ei henkilön tunnistusta näyttönimestä.

## P0.5 — Growth Pilot v1

**PASS luonnoksen olemassaolo / BLOCKED julkaisu**. Käytetään nykyistä `growthPilotDraft`-rakennetta, ei toista tuotekatalogia. 750 €/kk ilman ALV, 3 kk/2 250 € veroton vähimmäisarvo, kuukausittain etukäteen, 7 vrk; 12 sisältöä/30 vrk IG+FB, kampanjasivu, jatko toistaiseksi kuukauden irtisanomisajalla ellei muuta sovita. Muissa aiemmissa määrittelyissä myös yksi korjauskierros/ajastus/julkaisu/kuukausiraportti: näitä ei poisteta tai vahvisteta ristiriidan ohi, vaan alkuperäiset hyväksytyt kaupalliset dokumentit ratkaisevat.

- Verohallinnon aiemmin live-luetun lähteen mukaan markkinointi/mainonta yleisesti 25,5 %: https://www.vero.fi/yritykset-ja-yhteisot/verot-ja-maksut/arvonlisaverotus/toimialakohtaista-tietoa/bloggaamisen-arvonlisaverotu/ . Tässä ei tehty uutta yrityskohtaista verosoveltuvuusvarmennusta.
- 750 € + 25,5 % = 941,25 €/kk; 2 250 € + 25,5 % = 2 823,75 €, jos tämä verokanta soveltuu. Nämä ovat tarkistettavia luonnoslaskelmia, ei julkaistu veropäätös/hinnasto.
- Puuttuvat: hyväksytyn sisäisen lähteen ID/versio/hyväksyjä, kanavakohtainen 12 sisällön tulkinta, sopimuskauden/jatkon/irtisanomisen täsmällinen hyväksyntä, verovelvollisuus/myyntimaa ja veropäätöksen soveltuvuus.
- Ei julkaistua hinnastoseediä, provisiota, alennusta, sähköpostia tai allekirjoitusta. releaseApproved/taxVerified pysyvät false.

Seuraava: alkuperäisten lähteiden luvallinen luku, konfliktitaulukko ja nimetty kaupallinen hyväksyntä ennen nykyisen katalogiversion release-operaatiota.

## P0.6 — 20 prospektin ensimmäinen jono

**PASS tarkistimen toteutus / BLOCKED oikea 20 tietueen jono**.

`src/lib/crm/activation-readiness.ts` tarjoaa `prepareActivationQueue`-funktion ilman verkkoyhteyttä tai kirjoituksia. Se edellyttää lähdeviitteitä, tarkistus-/vanhenemisaikoja ja tarkistajatunnisteita yritysidentiteetille, ICP:lle, päätöksentekijälle, yhteystiedoille, historialle, estotarkistukselle ja hyväksynnälle; oikeaa orgia, validia Y-tunnusta, kohderyhmää, aktiivista myyntiomistajaa ja hyväksyjän oikeutta sekä täsmäävää hyväksyntärevisiota. Tuoreempi aineistotarkistus kuin hyväksyntä palauttaa stale-approval-syyn; vanhentunut/tulevaisuuteen päivätty tieto estää. Duplikaatti-ID tai Y-tunnus estää molemmat osumat.

Palauttaa vain rivinumerot ja estokoodit, ei kontaktitietoja, salaisuuksia tai lähdeaineiston tekstiä. Valitsee syötejärjestyksessä korkeintaan 20 kelpoista: järjestys ei ole kaupallinen ranking. Alle 20 => ready=false, ei puuttuvien rivien täyttöä. Raja on **offline-esivalmistelu, ei valtuutus**. Itse syötetyt todiste-DTO:t eivät ole faktavarmennus. Tämän tulos EI ohita gh_crm_ready/RLS/provider-oikeuksia. Todisteiden voimassaoloajat on määritettävä hyväksytyn lähdepolitiikan mukaan; koodiin ei keksitty päiväoletusta.

**Oikeaa aineistoa ei saatu luettua: varmennettujen todellisten prospektien määrää ei ole laskettu.** Ei väitettä, että tietokannassa olisi nolla kelvollista. Ei synteettistä listaa tuotantojonoksi.

## P0.7 — yksi koottu aktivointipyyntö, EI vielä toimeenpantava lupa

| Osuus | Suunniteltu kirjoitus/muutos | Ennen hyväksyntää vaadittava täsmennys | Palautus |
|---|---|---|---|
| Skeema | PR #26:n uusi lisämigraatio: 3 taulua, prospektivaihe, rajatut RPC/triggerit | tarkka lopullinen SHA/SQL-tiiviste + live-ledger/objektivertailu + natiivi PG17/provider/concurrency; ei jo asennettujen versioiden uudelleenajoa | erikseen hyväksytty eteenpäin korjaus; ei asiakas/audit-historian DROP |
| Vaiheet | hyväksytty nykytilaan sovitettu stage/edge-konfiguraatio | org-ID, nykyiset vaiheet ja käytetyt ID:t, vaikutettavat rivit; ei nykyisen konfiguraation ylikirjoitusta ilman karttaa | aiemman konfiguraation turvallinen palautus tai käytettyjen uusien vaiheiden deaktivointi; ei historian poisto |
| Lähdeaineisto | tarkastetut tuontierät → crm_contacts + kanoniset company_contacts-linkit; import events | lähteet/omistaja/versio, tarkka rivilista ja muutoslaskelma, ei ratkaisemattomia liitoksia; käsittelyerien säilytys/poistopolitiikka | sulje import; peru vain todistetut uudet virherivit erillisellä hyväksynnällä; ei vanhan kontaktin ylikirjoitusta |
| Vastuut | nimettyjen prospektien/yritysten hyväksytyt owner-muutokset | ID-kartta, oikeudet, ennen/jälkeen sekä tutkimus/myynti-RLS:n soveltuvuus | tallenna aiemmat omistajat, palauta vain jos niiden jäsenyydet edelleen validit; audit säilyy |
| Kelpoisuus | vain lähteillä perustellut kriteeri-/historia-/suppression-tarkistukset ja erilliset johdon review't | tarkka 20 ehdokkaan lista ja evidenssiversiot; estot eivät katoa tuonnilla | HOLD/uutta tutkimusta vaativa tila, vanhentuneen luvan sulkeminen; ei historian poistamista |
| Growth Pilot | draft-katalogi/tuotteet/hinnasto, erillinen release vasta vahvistetuille ehdoille | kaupallinen lähde/hyväksyjä, ALV-soveltuvuus, täsmällinen versio/sisältö | julkaistua versiota ei muuteta; käyttö estetään uudessa prosessissa/korjaus uutena versiona, olemassa olevat tarjoussnapshotit säilyvät |
| Frontend | hyväksytyn lopullisen commitin julkaisu olemassa olevaan Vercel-projektiin | nimetty SHA, nykyinen tuotanto-deployment, smoke/rooli/CRM-integraation tulokset | aiempi skeemaan yhteensopiva frontend; ei Auth/protection/RLS-purkamista |

**Tässä tehtävässä suunniteltuja tuotantokirjoituksia suoritettu: ei yhtään.** Ei piilotettua dry-run-kirjoitusta, dataexportia, role grantia tai automaattiviestiä. Hyväksyntäpyyntöä ei voi antaa toteutuskelpoisena ennen puuttuvia ID/rivi/evidenssi-/lähdetietoja. Kokoamispohja on olemassa, mutta tuntemattomien bulk-operaatioiden hyväksyntää ei pyydetä.

### Lopullinen vaihetilanne

| Tunniste | Tila | Toteutettu työ / lähde | Puute / tarvittava hyväksyntä / seuraava |
|---|---|---|---|
| P0.1 | PASS | Nykyinen Vercel/GitHub/pääsyinventaario | kohde-SQL-luku edelleen BLOCKED; ei uutta projektia |
| P0.2 | BLOCKED | luvallisten lähdeyhteyksien tarkistus + yhdistelymenettely | puuttuvat Drive/Gmail/CRM-työkalut ja lähdeinventaario; oikea dataset/dry-run tekemättä |
| P0.3 | PASS | yllä jokaisen vaiheen sisään/ulos/tieto/rooli/audit-sopimus | konfiguraatioehdotus tarvitsee hyväksynnän ja live-sovituksen; toteutuksen WON/PROPOSAL-lopputodisteportit FAIL |
| P0.4 | BLOCKED | vastuiden tarkistuskriteerit määritelty, ei myönnetty oikeuksia | oikeat henkilöt/jäsenyys-/roolimetatiedot varmennettava |
| P0.5 | BLOCKED | nykyinen v1-luonnos ja verolähde/konfliktit koottu | sisäiset lähteet ja julkaisu/verohyväksyntä puuttuvat |
| P0.6 | BLOCKED | uusi testattu offline-tarkistin | todelliset 20 prospektia ja evidenssi ei saatavilla; ei arvata |
| P0.7 | PASS | yksi rajattu aktivointipyyntöpohja ja palautus yllä | ei vielä hyväksyttävissä toimeenpantavaksi, tarkat kirjoitukset vasta luetun lähde-/SQL-näytön jälkeen |

Seuraava riippumaton P0-toteutus: PROPOSAL/WON-todisteporttien toteutussopimus (lähetys, asiakkaan hyväksynnän tiedostoviite/versio ja valtuutettu tarkistus) ilman automaattiviestejä; nykyinen pending-luovutus ei riitä. Samaan aikaan avataan nykyisten lähteiden luvallinen lukupolku — ei aineistojen uudelleen toimittamista julkiseen repositorioon.


## Tämän jatkomuutoksen suoritusnäyttö ja tiedostot

- `src/lib/crm/activation-readiness.ts`: uusi puhdas offline-valmiustarkistin; ei käyttöliittymä-/Auth-/SQL-kirjoitusmuutosta.
- `tests/company/operational.test.ts`: kaksi uutta testitapausta sisältävät tyhjän syötteen, kaikki kelpoisuusrajat, jokaisen todisteen vanhenemisen, hyväksyntäjärjestyksen/revision, duplikaatit ja 19/20/21 rajan sekä tuloksen tietojen minimoinnin. Vain synteettinen paikallisnäyttö.
- Tämä dokumentti: jokaisen vaiheen sopimus, lähdekartoituksen tarkka raja ja yksi koottu aktivointi-/palautuspyyntöpohja.
- Nykyiset yritys-/operatiiviset testit **18/18 PASS** tällä puulla, TypeScript **PASS**, tuotantobuild **PASS**, koko check/lint **PASS**. 72 ei-estävää varoitusta ja 18 infoa säilyy.
- Uutta UI:ta ei muutettu eikä uusia E2E-/live-SQL-ajoja tehty tässä jatkossa. Aiemman 6c0bc6c:n 43 selaintestin tulosta ei raportoida uutena suorituksena. Ei oikean lähdeaineiston dry runia tai 20 todellisen prospektin hyväksyntää.
- Ei migraatiomuutoksia, tuotantodataa, env-/Auth-/roolimuutoksia tai lähetettyjä viestejä. Toteutuksen hyväksyntä ei ole tuotantoaktivoinnin lupa.
