# Yrityskortin soitto ja puhelutuloksen pikakirjaus

## Pohja ja laajuus

Nykyinen main/tuotantopohja a4c3726a22c2ae95b95181a1888283184b5dfcf8, Vercel ghoulhouse-os-v1, Supabase twrpjexrsicaifnleewa. Haara feat/crm-quick-call-v1. Ei tuotantokirjoituksia, migraatioajoa tai julkaisua tässä työssä.

Yrityskortille lisätään yksi QuickCall-kooste olemassa olevan kortin yhteyteen; ei rinnakkaista kontaktilokia tai asiakasrekisteriä. Tavallinen tapahtumalomake ja kaikki vanhat yhteystieto-/hyväksyntä-/kieltotoiminnot säilyvät.

## Käyttöpolku ja 30 sekunnin tavoite

1. Omassa ajantasaisesti kontaktoitavassa jonossa olevan yrityksen yhteyshenkilön `Soita` avaa laitteen tel:-käsittelijän. Sovellus EI soita itsestään, lähetä viestiä, nauhoita tai todenna puhelun toteutumista. Puhelinnumerot normalisoidaan sallittuun numero/+ -muotoon; skriptit, URI-parametrit, lisänumerosyntaksi ja virheelliset arvot eivät tuota linkkiä.
2. Valitse yhteyshenkilö (valinnainen) ja tulos: Ei tavoitettu, Kiinnostunut, Ei kiinnostunut, Kartoitus sovittu, Soita myöhemmin, Kontaktointikielto.
3. Tulos ehdottaa muokattavaa seuraavaa toimenpidettä. Soita myöhemmin / Kartoitus sovittu -tuloksissa käyttäjä tarkentaa sovitun ajan seuraavaan toimenpiteeseen; mitään tarkkaa soitto-/tapaamisaikaa ei päätellä. Tämän version toimenpide on teksti, ei uusi kalenteritapahtuma tai muutettu määräaikalaskuri.
4. Lisätieto on vapaaehtoinen. Yksi tallennus kirjaa tuloksen ja seuraavan toimenpiteen. Lomakkeen pending-tila estää lisäklikkauksen; natiivi POST toimii ilman JavaScriptiäkin (tällöin käyttäjä täyttää toimenpiteen itse).

Alle30s on pikakirjauksen tavoite, EI puhelun keston tavoite. Playwright mittaa synteettisen käyttäjän kenttien täytöstä tallennuksen näkyvään vahvistukseen; automaation tulos ei todista oikeiden käyttäjien käyttöaikaa, verkon viivettä tai tuotantopalvelun SLO:ta. Ihmisen käytettävyyskoe jää erikseen tehtäväksi.

## Atominen tallennus ja idempotenssi

Ajamaton lisämigraatio `20261228083000_crm_quick_call_v1.sql` lisää nykyiseen crm_contact_history-tauluun rajatut call_request_id/outcome/contact_id/next_action-sarakkeet ja payload-completeness/unique-index-rajoitteet. Ei uutta rinnakkaista tapahtumataulua. Aiemmat15 migraatiota säilyvät tavuittain.

Rajattu `gh_crm_quick_call` käyttää SECURITY DEFINERia tyhjällä search_pathilla; varmentaa nykyisen auth.uid:n aktiiviset sales.read+sales.update-oikeudet ja nykyisen organisaation. Lukitsee yrityksen, hyväksyy vain saman yrityksen saman orgin yhteyshenkilön ja kuusi sallittua tulosta. Muu tulos kuin kielto vaatii oman yrityksen ja gh_crm_ready=true suoraan tietokannassa, ei pelkän näytetyn soittopainikkeen.

Sama org/actor/request-ID ja sama kanoninen sisältö palauttaa alkuperäisen tapahtuman tekemättä uutta toimenpidepäivitystä. Muuttuneella sisällöllä tunnistetta ei voi käyttää uudelleen. Tämä palauttaa vain jo tallennetun tapahtuman, ei uutta kontaktointilupaa yrityksen tilan muuttuessa.

Yhdessä PostgreSQL-transaktiossa:
- lisätään nykyinen crm_contact_history-tapahtuma (`contact/phone`, kiellossa `opt_out/phone`), teksti sisältää tuloksen ja mahdollisen lisätiedon;
- olemassa olevat historia-/kelpoisuus-/auditointi-/seurantatriggerit toteutuvat normaalisti;
- päivitetään crm_companies.next_action samaksi kuin tapahtuman call_next_action;
- palautetaan tapahtuman ID vain jos KAIKKI onnistui. Virhe viimeisessä päivityksessä peruu myös historiarivin, HOLD/ESTO-muutoksen, company_events-auditoinnin ja automaattisen seurantatehtävän.

Uudet sarakkeet eivät saa suoraa API INSERT/UPDATE-granttia. RPC on uusi rajattu kirjoituspolku. Olemassa oleva suorien historiakirjausten polku säilyy vanhoille tapahtumille; se ei voi väärentää uuden payloadin request-ID:tä tai tulosta. Palvelinreitissä käytetään olemassa olevaa workspaceMutation/CSRF/SSR-jäsenyysrajaa; ei service-role-avainta selaimeen.

## Kelpoisuus ja jatkotehtävät

Nykyinen yhteydenottokäytäntö säilyy: kirjattu yhteydenotto asettaa HOLD-seurannan, eikä Kiinnostunut tai Kartoitus sovittu ole myyntihyväksyntä, tarjous, sopimus tai voitettu kauppa. Seuraava soitto edellyttää normaalia ajantasaista kelpoisuusvarmennusta.

Kontaktointikielto tallentaa ESTO-tilan ja nykyisen suppression-ketjun. Sen voi kirjata sales.read+sales.update-oikeudella myös muulle kuin omalle/kelpoiselle yritykselle, koska kiellon vastaanottamista ei saa estää menetetyllä kontaktointiluvalla; muuta puhelutulosta tai tel-linkkiä tämä poikkeus EI avaa. Kiellon seuraava toimenpide pakotetaan DB:ssä muotoon `Ei yhteydenottoja – kontaktointikielto`. Nykyinen estotriggeri peruu avoimet automaattiset jatkotehtävät. Muita manuaalisia tehtäviä tai vanhaa historiaa ei poisteta.

Olemassa oleva seurantatehtävän luonti (kaksi Helsingin kalenteripäivää myöhemmin, tarkistustehtävä) säilyy. Pikakirjaus ei luo toista rinnakkaista tehtäväautomaatiota, muuta määräaikaa tai lähetä asiakasviestiä. Tarkka sovittu aika kirjataan toimenpiteeseen; erillinen kalenteri-/muistutusominaisuus ei kuulu tähän työhön.

## Varmennus ja julkaisu

Kohdennetut SQL-testit: kuusi tulosta, idempotenssi, payloadin muuttamisen esto, oma ajantasainen kelpoisuus, org/contact-rajat, puuttuvat oikeudet, suoran sarakepäivityksen esto, pakotettu viimeisen kirjoituksen epäonnistuminen ja kaikkien taulujen ennen/jälkeen-vertailu, suppression+automaattisten tehtävien tila, turvallinen tel:-linkki ja CSRF.

SQL-taustainen selainpolku: tel-href (ei oikeaa soittoa), kuusi valintaa, mobiilin axe/ylivuoto/kuva, tulos+toimenpide+lisätieto, uudelleenlatauksen jälkeinen seuranta/soittolinkin poistuminen, kielto ja poistuminen jonosta. Vanhan yritystestifixtuurin yhden hakutuloksen alku oletus rajataan nimihakuun, koska erillinen uusi synteettinen puheluyritys on tarkoituksella lisätty; vanhoja työnkulkuassertioita ei poisteta.

Nykyinen main sisälsi yhden Biome-estävän importtiryhmittelyvirheen tests/auth/role-home-http.spec.ts-tiedostossa. Korjattu vain yksi tyhjä rivi, ei säännön poistoa. Nykyisen mainin kaupallinen selainregressio käytti myös poistunutta allekirjoitusvaroitustekstiä, eikä sen paikallinen REST-adapteri tuntenut uutta commercial_contract_signatures-taulua. Testiadapteri ja odotukset sovitettiin nykyiseen skeemaan: allekirjoituksen on edelleen oltava todentamaton eikä lähetys ole allekirjoitus. Sovelluksen sopimus-/maksulogiikkaa ei muutettu.

Lopulliset suoritetut testimäärät, commit/PR/preview ja kuvamittaus raportoidaan todellisista tuloksista.

Kaikki testit käyttävät vain synteettistä aineistoa eristetyssä PostgreSQL-moottorissa ja loopback Auth/REST-fixtuurissa. Tämä EI ole aidon Supabase Auth/PostgRESTin, tuotantodatan tai natiivin rinnakkaisuuden hyväksyntä. Live-Preview vaatii sovellusistunnon ja hyväksytyn skeeman; niitä ei korvata fake-sessionilla. Tuotantokäyttö vaatii tämän lisämigraation/live-yhteensopivuuden ja erillisen julkaisuhyväksynnän. RLS/RBAC/markkinointikieltoja ei heikennetä, eikä asennettuja migraatioita ajeta uudelleen.
