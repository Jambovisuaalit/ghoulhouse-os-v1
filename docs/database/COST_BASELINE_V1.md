# COST_BASELINE_V1

26.12.2026 UTC. Kohde ja luokitukset: [ympäristöauditointi](SUPABASE_ENVIRONMENT_AUDIT_V1.md).

**BLOCKED – toteutunut kustannusbaseline puuttuu.** Supabase-tilaus, organisaatio, projektin compute, käyttömäärät ja laskut eivät ole luettavissa tässä auditoinnissa. Alla olevat julkiset listahinnat eivät ole tämän tilin nykykulu, sitova tarjous tai ostosuositus. Tuntematon kustannus ei ole 0 euroa/dollaria. Vercelin tilaus ei kerro Supabasen tilausta.

## 1. Tilikohtaiset tarkastukset

| ID | Tarkastuskohde | Tila | Tarvittava näyttö |
|---|---|---|---|
| COST-01 | Supabase billing owner ja organisaatio | BLOCKED | Tilikohtainen, redaktoitu omistajuus-/organisaatiovarmennus |
| COST-02 | Nykyinen plan, sopimushinnat, laskutusjakso ja valuutta | BLOCKED | Nykytilan tilaus-/laskutusmetadata; ei maksukorttitietoja |
| COST-03 | Projektien määrä, erilliset compute-koot ja toteutuneet tunnit | BLOCKED | Myös paused/branch/replica-instanssit ja krediittien kohdistus |
| COST-04 | Toteutunut MTD-kulu ja seuraavan laskun arvio | BLOCKED | Tarkka UTC-jakso, perusmaksut, käyttö, lisäosat, krediitit, verot |
| COST-05 | MAU, levy, Storage, cached/uncached egress, Realtime, funktiot, lokit ja quota | BLOCKED | Projektin ja organisaation käyttö-/raja-arvot erikseen |
| COST-06 | Spend Capin tila, mitä se kattaa, ja ylitysveloitusten hyväksyntä | BLOCKED | Tilin asetus; Pro-defaultia ei oleteta tilin nykytilaksi |
| COST-07 | Backupit/PITR, retentio ja lisäosamaksut | BLOCKED | Todelliset backup-listat, aikaleimat, palautusikkuna ja palvelusopimus |
| COST-08 | Hyväksytty kuukausibudjetti ja hälytys-/keskeytysrajat | DECISION_REQUIRED | Laskutusomistajan päätös; Spend Cap ei ole yleinen budjettikatto |
| COST-09 | Julkinen hinnasto ja laskutusmalli tarkistettu | PASS | Alla olevat ensisijaiset sivut luettu 26.12.2026 |
| COST-10 | Maksullisia resursseja tai tilausmuutoksia ei luotu tässä työssä | PASS | Vain lukutoimet ja paikalliset testit; ei provisioning/PITR/branch-ostoa |
| COST-11 | Varmistus palautuu vaaditussa RPO/RTO:ssa | BLOCKED | Eristetyn palautusharjoituksen toteutunut aika, eheys ja oikeudet |

## 2. Julkiset listahinnat ja kiintiöt – eivät tämän tilin nykyiset rajat

**PASS vain dokumentaation tarkastukselle.** Lähteet [pricing](https://supabase.com/pricing) ja [compute usage](https://supabase.com/docs/guides/platform/manage-your-usage/compute), live-sivut luettu 26.12.2026 UTC. Summat USD, ei vero-/valuuttakäsittelyä.

| Julkinen tuote / erä | Julkinen tieto | Soveltuminen kohdetiliin |
|---|---|---|
| Free | 0 USD/kk, 2 aktiivisen projektin raja; ei-aktiivinen projekti voi pauseutua viikon jälkeen | BLOCKED |
| Pro | Alkaen 25 USD/kk organisaatio; maksettujen planien 10 USD/kk compute-krediitti yhteensä | BLOCKED |
| Team | Alkaen 599 USD/kk | BLOCKED |
| Micro compute | 0,01344 USD/tunti, noin 10 USD/kk | BLOCKED |
| Small compute | 0,0206 USD/tunti, noin 15 USD/kk | BLOCKED |
| Pro MAU | 100 000/kk sisältyy, ylitys 0,00325 USD/MAU | BLOCKED |
| Pro tietokantalevy | 8 GB/projekti, ylitys 0,125 USD/GB | BLOCKED |
| Pro uncached/cached egress | 250 GB / 250 GB; ylitys 0,09 / 0,03 USD/GB | BLOCKED |
| Pro tiedostotallennus | 100 GB, ylitys 0,0213 USD/GB | BLOCKED |
| Pro daily backup | 7 päivän säilytys | BLOCKED |
| Team daily backup | 14 päivän säilytys | BLOCKED |
| PITR 7/14/28 päivän palautusikkuna | Backup-ohje: 0,137 / 0,274 / 0,55 USD/tunti, noin 100 / 200 / 400 USD/kk | BLOCKED |

Jos julkisen laskurin pyöristetty kuukausiluku ja tuntihinnasto eroavat, käytetään budjetissa tuntihintaa × todelliset laskutettavat tunnit sekä tilin sopimusta. Esim. Large on pricing-taulukossa pyöristetty 110 USD/kk ja compute-ohjeessa noin 111 USD/kk; tätä ei ratkaista arvaamalla tilin laskua. Kiintiön scope (organisaatio/projekti/tuote), mahdolliset sopimuspoikkeamat ja kulutuskertymä on tarkistettava ennen taloushyväksyntää.

### Ehdolliset esimerkit

**PASS laskentatavan havainnollistamiselle, BLOCKED tilikohtaiseksi arvioksi.** Oletukset: yksi Pro-organisaatio, koko sen 10 USD:n kuukausikrediitti käytettävissä näille projekteille, 730 laskutettavaa tuntia, ei lisäosia/ylityksiä/veroja.

- Pro + 1 Micro: 25 + 730 × 0,01344 − 10 = **24,8112 USD**, noin 25 USD/kk.
- Pro + 2 Micro (esimerkiksi erilliset testi ja tuotanto): 25 + 2 × 730 × 0,01344 − 10 = **34,6224 USD**, noin 35 USD/kk.
- Pro + 1 Small: 25 + 730 × 0,0206 − 10 = **30,038 USD**, noin 30 USD/kk.
- Yhden projektin 7 päivän PITR lisää esimerkkikuukaudessa 730 × 0,137 = **100,01 USD**; erillinen hyväksyntä tarvitaan. Tämä ei väitä PITR:n olevan käytössä.

Krediitti ei ole 10 USD jokaiselle projektille. Käynnissä oleva compute laskutetaan tietokannan aktiivisesta käytöstä riippumatta, ja osa tunnista laskutetaan täytenä tuntina dokumentaation mukaan. Testi-/staging-ympäristön eristäminen voi kasvattaa kustannusta; uutta projektia tai maksullista branchia ei saa luoda ilman erillistä hyväksyntää.

## 3. Spend Cap ja budjetti

**PASS – lähdetieto:** [Supabase cost control](https://supabase.com/docs/guides/platform/cost-control) sanoo Spend Capin olevan Pro-ominaisuus ja kattavan vain tiettyjä usage-eriä, kuten levyä, egressiä, MAU:ta, Storagea, Realtimea ja osaa lokikuluista. Se **ei kata** mm. compute-, branching-/replica-compute-, custom domain-, lisä-IOPS/throughput-, IPv4-, log drain- tai PITR-maksuja.

**BLOCKED – tilin nykytila:** Capin päälläolo, käytössä olevat tuotteet ja kiintiöiden scope eivät ole tiedossa. “Spend Cap on” ei todista, ettei budjetti voi ylittyä. **DECISION_REQUIRED:** hyväksytään kuukausibudjetti, vastuuhenkilö ja seuranta/raportointitiheys sekä sovelluksen kuormitus- ja väärinkäyttörajoitukset. En aseta oma-aloitteisesti rahamääräisiä hälytysrajoja.

## 4. Varmuuskopiointi ja kustannus-/palautusraja

**PASS – lähdetieto, ei tilikohtainen varmennus:** [Database Backups](https://supabase.com/docs/guides/platform/backups) kertoo päivittäisistä varmistuksista Pro/Team/Enterprise-projekteille, retention 7/14/enintään 30 päivää. Free-projektin vastuulla on erillinen vienti/varmistus. PITR on lisäosa; ohjeen mukaan sen käyttöönotto korvaa daily-backup-menetelmän, eikä kahta mallia saa olettaa erillisiksi saman ajan turvaverkoiksi.

**BLOCKED:** ei backup-ID:tä, viimeisen onnistumisen aikaa, retention-asetusta, PITR:n todellista earliest/latest-ikkunaa tai palautusharjoitusta. Hintapaketin lupaus ei osoita onnistunutta varmistusta.

**PASS – rajauksen tunnistaminen:** tietokantabackup ei sisällä Storage API:n binääriobjekteja. Custom-roolien salasanat eivät sisälly päivittäisvarmistukseen. Palautus korvaa nykyistä tilaa ja voi katkaista palvelun; palautusharjoitus tehdään ensin erilliseen hyväksyttyyn kohteeseen. Replikointi, subscriptionit, Auth/Storage-konfiguraatio, salaisuudet ja app-versio tarvitsevat oman tarkistuksensa. Ei projektin poistoa “rollbackina”.

## 5. Kustannusbaselineen tarvittava salaisuuksista puhdistettu toimitus

| Kenttä | Tila nyt |
|---|---|
| Organisaation varmennettu tunniste ja laskutuksen omistajan rooli, ei henkilön maksutietoja | BLOCKED |
| Laskutusjakso alkaen/päättyen UTC, plan, laskutusvaluutta ja mahdollinen sopimushinta | BLOCKED |
| Projekti-/ympäristökohtainen compute-koko ja tunnit, levy/IOPS/throughput, muut add-onit | BLOCKED |
| Kuukauden toteutuneet usage-erät + kiintiöt ja viimeisin lasku/kustannusarvio | BLOCKED |
| Krediitit ja niiden organisaatiotason kohdistus; verojen/valuutan raportointikäytäntö | BLOCKED |
| Spend Cap -tila ja todelliset ylitysrajoitukset | BLOCKED |
| Backup-/PITR-asetukset, retention, viimeinen onnistuminen ja palautustestin kustannus | BLOCKED |
| Hyväksytty käyttöbudjetti, poikkeamien käsittelijä ja testiympäristökulujen lupa | DECISION_REQUIRED |

Todellisia laskuja tai yksityistä projektimetatietoa ei julkaista sellaisenaan tässä julkisessa repossa. Dokumenttiin lisätään vain omistajan hyväksymä redaktoitu yhteenveto ja sen ajankohta. Raportin nykyinen NO-GO ei poistu julkista hinnastoa uudelleen lukemalla.

## Lähteet

- https://supabase.com/pricing
- https://supabase.com/docs/guides/platform/manage-your-usage/compute
- https://supabase.com/docs/guides/platform/cost-control
- https://supabase.com/docs/guides/platform/backups

Kaikki yllä luettu tämän auditoinnin aikana 26.12.2026 UTC; lähteet koskevat palvelun yleistä tarjontaa, eivät varmennettua asiakastiliä.
