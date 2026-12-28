# Operatiivisen frontendin yhteensovitus

## Todellinen tuotanto ja julkaisuhaara

Vercel API `/v9/projects/ghoulhouse-os-v1` tarkistettu 28.12.2026:
- Konfiguroitu automaattinen tuotantohaara: **main**.
- Tosiasiallinen domainia palveleva deployment: **dpl_37u6g4nS7N5GMrePGteC4dAdwcRA**.
- Sen Git-haara: **feature/gh-master-data-standardization-v1**.
- Sen commit: **a6e621708dd7b9f63291dd70ed0d06acaa8eec37**.
- Vercel Authentication: **all**.

Pelkkä main-haaran asetus tai READY-esikatselu ei todista mitä domain tällä hetkellä palvelee. Tässä työssä ei vaihdettu tuotantohaaraa, aliasosoitteita, suojausta tai tuotantojulkaisua.

Yhdistetty CRM:n operatiivinen/evidenssi/hinnastototeutus on **release/crm-evidence-consolidation-v1**, PR #29, lähtöcommit **bcaa7efffc9fbb0b88de9f872c74b42def53a230**. Se sisältää #26/#27:n työn ja tuotannon master-data-suojauksen. Tätä samaa julkaisuhaaraa täydennetään, ei perusteta rinnakkaista CRM:ää tai toista julkaisu-PR:ää. Uudempi ehdokas sisältää myös tarjousnäytön sopimuskausisidonnan sekä offer/decision-vaiheiden portit. Vanhempien kehityshaarojen koko sisältöä ei yhdistetä uudelleen tai ylikirjoiteta uusimpia suojauksia.

## Navigaation rajaus

Sivupalkki, mobiilivalikko ja komentovalikko käyttävät samaa oikeussuodatettua reittirekisteriä. Myös työpöydän linkkikortit käyttävät sitä aiempien tyhjien dashboardien sijaan.

Näkyvät operatiiviset kohteet: työpöytä, tietuehaku, omat myyntitehtävät, yritysrekisteri, kontaktit, oma myyntijono, myyntiputki, tarjoukset, sopimusluonnokset, tuotteet/hinnastot, kaupallinen näyttö, jäsenluettelo oikeuden mukaan ja omat asetukset. Profiili, organisaatiovalinta ja uloskirjautuminen säilyvät.

Poistettu päävalikosta: asiakkuus-, projekti-, tuotanto-, materiaali-, talous-, HR-, raportointi- ja järjestelmänhallintademot, joilla ei ole valmista operatiivista tietolähdettä. Kaupallisen alivalikon irralliset versiovertailu-/PDF-esikatselu-/tuotekortti-/pohjapaikkamerkit eivät enää houkuttele toimimattomaan työnkulkuun. Oikea PDF-lataus, tarjousversion näyttö ja tuote-editori säilyvät toimivissa näkymissä.

Vanhoja URL-reittejä ei poisteta eikä niiden suojauksia heikennetä. Niitä testataan edelleen suoran URL-pääsyn ja oikeuseristyksen osalta. Valikkorajaaminen ei itsessään ole valtuutus. Tuotanto- ja HR-moduulien valmistumista ei väitetä tällä muutoksella.

## Todellinen tiedonkäsittely, ei esimerkkidatan korvaajaa

Pyyntökohtainen Supabase SSR -asiakas varmentaa käyttäjän ja valitun aktiivisen organisaation. Olemassa oleva `global.fetch` käyttää **cache:no-store** ja 8 sekunnin aikakatkaisua; workspace-layout on dynaaminen. Valmiita tietopolkuja ei korvattu paikallisilla JSON-esimerkeillä tai omilla rekistereillä.

| Näkymä | Olemassa oleva auktoritatiivinen tietolähde |
|---|---|
| Yritykset / profiili / kontaktit / historia | crm_companies, crm_contacts, crm_contact_history; eksplisiittinen org- ja yritysrajaus |
| Oma jono / työpöydän yritysmäärä | crm_contactable_companies, nykyinen hyväksyntä- ja estoraja |
| Myyntiputki / työpöydän arvio | crm_active_opportunities, sales_pipeline_stages ja sallitut siirtymät; arviota ei nimetä liikevaihdoksi |
| Tehtävät / ilmoitukset | sales_tasks, org + oma käyttäjä |
| Tutkimus / hyväksynnät / kelpoisuus | olemassa oleva prospekti-, lähde-, varmennus- ja hyväksyntäketju |
| Tuotteet / tarjoukset / sopimusluonnokset | commercial_catalog_versions/products/releases, commercial_offers/approvals/contract_drafts; master-data DB-portit säilyvät |
| Kaupallinen näyttö | commercial_evidence_sources/events ja palvelin/DB-portit; ei itsesyötetyllä URL:llä syntyvää hyväksyntää |

Kontaktin nimihaku kohdistuu nyt crm_contacts-tauluun, säilyttää organisaatiorajauksen ja hakusanan sivutuksessa sekä poistaa wildcard-merkit. Yritykset ratkaistaan eksplisiittisellä saman orgin haulla, ei epäselvällä PostgREST-embedillä.

Korjattu työpöydän arvolaskenta: null/virheellinen lataus ja kaikki puuttuvat kauppa-arvot eivät näy nollamyynniksi tulkittavana summana. Aito tyhjä tulos voi näyttää nollan; osittaisen summan puuttuvien arvojen määrä kerrotaan. MRR/laskutus eivät synny tarjousarviosta.

Preview-haaran neljä olemassa olevaa asetusta luettiin turvallisesti ja varmennettiin: URL twrpjexrsicaifnleewa, publishable-avaintyyppi, Auth=true ja haaraorigin. Arvoja ei kopioitu lähdekoodiin, lokitettu tai muutettu tässä työssä. Se ei osoita live-skeeman/migraatioledgerin vastaavuutta eikä oikean käyttäjän hyväksyntäpolkua.

## Varmennus ja julkaisuportti

Lisätty testit kaikkien oikeuksienkin demottomalle navigaatiolle/komentovalikolle/työpöytälinkeille, kaupallisten alivalikoiden rajaukselle, kontaktin oikealle SQL-haulle sekä puuttuvan summan ja aidon nollan erolle. Vanhat suoran URL-pääsyn oikeustestit säilyvät. Koko regressioketjun ja GitHub-ajojen tulokset raportoidaan vasta ajojen valmistuttua PR #29:n tarkalle headille.

**Ei tuotantojulkaisua tai tuotantomigraatioita.** Tietokantaan ei kirjoitettu tässä työssä. Nykyisen kohteen live-skeema-/ledger-yhteensopivuus ja oikean käyttäjän kirjautunut Preview-E2E jäävät erikseen varmentamattomiksi ilman vastaavaa hallittua suoritusvälinettä/istuntoa. Paikalliset Auth/REST-fixtuurit käyttävät oikeaa eristettyä PostgreSQL-moottoria, eivät tuotantodataa tai aitoa GoTrue/PostgREST-palvelua. Julkaisu vaatii edelleen nämä portit ja erillisen tuotantohyväksynnän.
