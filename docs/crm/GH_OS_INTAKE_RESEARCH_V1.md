# CRM Intake – tutkimus ja yritysidentiteetti

## Pohja ja rajaus

Haara `feat/crm-intake-research-v1`, pohja `release/crm-evidence-consolidation-v1` / 889ca9c108bc47e6c836a5c58b8d1f517c7c6bdc (PR #29). Ei rinnakkaista yritysrekisteriä, demodataa sovellukseen tai tuotantokirjoituksia. Yritysmaster on edelleen crm_companies. Vanha intake-taulu sisältää lähderivit eikä muutu kontaktoitavaksi rekisteriksi.

## Todettu lähtötila

Nykyinen versioitu intake-skeema sallii sovellukselle sales.read-RLS:llä vain lähderivin turvallisen perustietojen SELECTin. raw_record, lähdeaineiston muut sisäiset metatiedot ja suora linkityksen UPDATE eivät ole API-käyttäjän käytettävissä. Vanha research/suppression-näkymä vain listasi source_kind-rivejä, ilman neljää ryhmää tai atomista yrityksen muodostusta.

Live-skeemaa/ledgeria ei ole voitu tämän työn työkaluilla SQL-suorittaa. Toteutus perustuu nykyiseen Git-skeemaan ja eristettyihin tietokantoihin; aiempaa käyttäjän asennusilmoitusta ei väitetä uudeksi live-näytöksi.

## Ryhmät / tutkimusnäkymä

Nykyiset `/workspace/crm/research` ja `/workspace/crm/suppression` käyttävät yhteistä IntakeResearch-komponenttia ja `crm_intake_research`-näkymää. Oletus on tutkimuksessa varmennettavat ja estolistassa estetyt; molemmissa neljä eksplisiittistä ryhmää, serverin org-rajatut määrät, nimihaku, vakaa nimi+ID-järjestys ja 50 rivin sivutus.

Luokittelu on poissulkeva, tässä etusijajärjestyksessä:
1. **Estetyt**: estolähde, ESTO-lähdetila, samaan orgiin osuva estoaineiston Y-tunnus/domain/normalisoitu nimi tai linkitetyn yrityksen ESTO. Linkki ei peitä estoa.
2. **Linkitetyt**: jäljelle jäävä linked_company_id on olemassa. Näyttää linkin samaan yritysmasteriin. Vanha operaattorilinkki ei itsessään ole tämän uuden toiminnon varmennus.
3. **Tunnistamattomat**: ei linkkiä eikä Y-tunnusta. Nimi/domain eivät yksilöi yritystä automaattisesti.
4. **Varmennettavat**: ei linkkiä, lähteessä kelvollisen muotoinen Y-tunnus. Tarkistussumma EI todista oikeaa yritystä, aineiston ajantasaisuutta tai myyntikelpoisuutta.

HOLD ei muutu hyväksynnäksi. Ryhmämäärät koskevat sallittua orgia kokonaisuutena, nimihaku sen ryhmän rivejä. Virhe näyttää tietopalveluvirheen, ei onnistunutta tyhjää jonoa. Raaka lähdeaineisto ja asiakastunnukset eivät päädy HTML:ään.

## Yritysidentiteetin muodostaminen / luottamusraja

Uusi rajattu `gh_crm_intake_identity`-RPC:
- Edellyttää palvelimella JA DB:ssä saman nykyisen aktiivisen jäsenen oikeuksia sales.read + sales.create + management.write. Uusia rooleja ei myönnetä; tiukempi identiteettitarkastusoikeus noudattaa nykyistä johdon varmennusrajaa. Todellisten käyttäjien yhteensopivuus varmennettava ennen aktivointia.
- Käyttäjä lukee alkuperäisen luotettavan lähteen erikseen, syöttää siitä varmennetun Y-tunnuksen ja virallisen nimen, yksityisen dokumenttiviitteen sekä perustelun ja vahvistaa alkuperäisen aineiston tarkastuksen. Ei valmiiksi rastitettua hyväksyntää tai valmiiksi varmennetuksi nimettyä lähdenimeä.
- **Tämä on valtuutetun henkilön dokumentoitu manuaalinen lähdetarkastus, EI itsenäinen YTJ-/PRH-/allekirjoitusproviderin autenttisuusvarmennus.** Checkbox/viite ei koneellisesti todista dokumenttia aidoksi; tarkastajan toimivalta ja todellinen alkuperäisen lähteen tarkastus ovat eksplisiittinen operointiraja. Älä merkitse sitä automaattisesti varmennetuksi viranomaisdataksi.
- Dokumenttiviite on rajattu yksityinen tunniste. Ei credential-bearing/signed URL -osoitteita, kyselyparametreja, fragmentteja tai kontrollimerkkejä. Ei raw_recordin julkistamista tai uusien ulkoisten yhteyksien käyttöä.
- Riville FOR UPDATE; samalla orgilla sama intake ja nykyisen name/business_id/domain/review_status/link-snapshotin vertailu. Vaihtunut lähderivi vaatii uudelleenlatauksen/tarkastuksen. Jo linkitettyä vanhaa riviä ei voi uudelleenkohdistaa tällä toiminnolla.
- Olemassa oleva lähde-Y-tunnus ei saa vaihtua toiseksi. Ei fuzzy-nimi/domain-linkitystä. Estolähde/ESTO ja ristiriitainen tai estetty master-yritys estävät atomisesti toiminnon. Estot tarkistetaan myös uuden kiellon jälkeen tehdyllä idempotenssiuusinnalla.
- Yritys ratkaistaan vain org+varmennettu Y-tunnus -avaimella. Samanniminen eri tunnus ei yhdisty. Olemassa olevan masterin nimen on vastattava tarkastettua virallista nimeä case+trim-tasolla; muita tietoja ei korvata. Nimiristiriita jää erilliseen operaattoritarkastukseen eikä synnytä duplikaattia.
- Uusi master luodaan alkuperäisillä turvallisilla oletuksilla: EPÄSELVÄ, ICP0, ei vastuuhenkilöä, ei kontaktointi-/markkinointilupaa, ei prospekti-/myyntihyväksyntää. Lähteen domainia, ICP:tä, henkilötietoja tai kelpoisuustilaa ei kopioida tarkastamattomina. Olemassa olevan masterin kelpoisuutta ei nosteta eikä muuteta linkityksessä.
- Uusi linkki, yksilöllinen append-only tarkastustapahtuma ja olemassa olevaan company_events-historiaan rajattu metadata kirjoitetaan yhdessä transaktiossa. Osittainen epäonnistuminen peruu koko operaation. Sama actor+identiteetti+lähde+perustelu palauttaa saman yrityksen ilman duplikaatteja; eri sisältö ei voi käyttää vanhaa varmennusta.

## Tietokantamuutos

Ajamaton lisämigraatio `20261228070000_crm_intake_identity_v1.sql`:
- Yksi auditointitaulu **crm_intake_identity_events**, ei toinen yritys-/lähderekisteri. UUID/org/intake/company/actor, virallinen nimi ja Y-tunnus, yksityinen lähdeviite/perustelu ja palvelimen kellon verified_at.
- RLS: orgin sales.read-luku; ei authenticated/anon/service_role INSERT/UPDATE/DELETE-oikeutta. RPC ainoa sovelluksen kirjoituspolku. UPDATE/DELETE estetään historiatriggerillä. Korjaus-/säilytysmenettely tarvitsee erikseen hyväksytyn operaattoriprosessin; tässä ei keksitä säilytysaikaa tai poisteta alkuperäistä näyttöä.
- SECURITY INVOKER -lukunäkymä **crm_intake_research** ei ohita lähde-/mastertaulujen RLS:ää ja rajattuja sarakegrantteja.
- SECURITY DEFINER -RPC, tyhjä search_path, eksplisiittiset nykyjäsenen oikeudet, org/FK/uniikki- ja lähdetarkistukset, rajattu EXECUTE. Ei suoran intake-taulun kirjoitusgranttien avaamista.
- Manifesti ja oikeasta eristetystä 37 public-taulun skeemasta generoidut TS-tyypit. Aiemmat 11 SQL-tiedostoa säilyvät muuttumattomina. Readiness-vertailu tunnistaa aiemman candidate-tilan before_intakeksi ja uuden 12 version ehdokkaan; tuotanto-ensin-testin delta täydentyy.

## Testit / rajaukset

Uudet SQL-integraatiot kattavat ryhmät/eston etusijan/raakadatan pääsyrajoituksen, tarkastusoikeudet/aktiivisen jäsenyyden/organisaatiorajan, väärän Y-tunnuksen, snapshotin vanhenemisen, nimen ristiriidan, vain vahvistetun dokumenttiviitteen hyväksymisen, suoran API-kirjoituksen eston, atomisen olemassa olevan yrityksen uudelleenkäytön, toiston yhden auditointitapahtuman ja kontaktoimattomat oletukset. CSRF-testissä ei kirjoituksia. Kaikki lähteet/tiedot synteettisiä.

SQL-taustainen Playwright-työnkulku avaa kaikki neljä ryhmää, hakee rivejä, tarkastaa tunnistamattoman identiteetin lomakkeella, vahvistaa pysyvän master-linkin uudelleenlatauksen yli ja ettei yritys ilmesty aktiiviseen jonoon. Vaalea 320px/tumma1280px, ylivuoto/axe/kuvat. Todellisten lähteiden aitoutta ei päätellä fixtuureista. Kehitystestien aikaleima-/tyyppimuotoilu- ja synteettiset tunniste-/estofixtuurit korjattiin, ei DB-rajoja lievennetty.

Lopulliset testitulokset kirjataan PR:n tarkalle julkaistulle SHA:lle todellisen suorituksen jälkeen. Paikallinen SQL/SDK/REST-adapteri ei korvaa aitoa Supabase Auth/PostgREST/live-ledger-varmennusta eikä natiivin PostgreSQL:n rinnakkaisten tunnistuspyyntöjen kilpailutestiä.

**Ei tuotantomigraatiota, data-/käyttäjä-/hintamuutosta tai julkaisua.** GO katselmointiin vain suoritettujen testien laajuudessa. Käyttöönotto vaatii nykyisen kohteen ledger/skeemavertailun, lähdetarkastuksen ja auditointidatan käyttö-/säilytyspäätöksen sekä erillisen migraatio-/frontend-hyväksynnän. Yritysidentiteetti ei koskaan ohita nykyistä CRM-kelpoisuus- ja markkinointikieltoporttia.
