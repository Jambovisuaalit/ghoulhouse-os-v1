# Operatiivisen käyttöliittymän yhtenäistäminen V2

## Pohja ja rajaus

Nykyinen tuotantocommit352b5ac / henkilökohtaisen jonon haara. Muutos jatkaa samaa sovellusta ja nykyisiä GhoulHouse-patterneja. Ei uutta design systemiä tai komponenttikirjaston vaihtoa. Puuttuvia liiketoimintamoduuleita ei aktivoida.

## Yhtenäistetty esityskerros

- Operatiiviset CRM-, kaupallinen-, asiakasrekisteri-, talous-, organisaatio-, profiili- ja asetussivut käyttävät samaa PageHeader-rakennetta kuin työpöydät, haku ja tehtävät. Profiili/asetukset eivät lisää toista murupolkua kuoren valmiin murupolun rinnalle.
- CRM:n otsikko on CRM-yhteenveto, luontinäkymä Uusi yritys ja kontaktinäkymä Kontaktit. Yritysrekisteri ja asiakasrekisteri pysyvät eri käsitteinä.
- Yksi esityssanasto CRM:n tiloille: EPÄSELVÄ→Tarkistettava, OK→Tarkistettu, HOLD→Seurannassa, ESTO→Kontaktointi estetty. ESTO voi johtua muustakin kuin laillisesta markkinointikiellosta; sitä ei nimetä asiakashyväksynnäksi. Tarkistettu-tila ei takaa kontaktointikelpoisuutta, joka näytetään erikseen tietokannan nykyisen portin mukaan.
- Sanasto koskee yritystilan esitystä, ei johdon erillisen hyväksyntäpäätöksen merkitystä. Kaikki `<option value>`-arvot, defaultValue-tilakoodit ja palvelin-/DB-enumit säilyvät alkuperäisinä. Ei tekstin perusteella tehtävää valtuutusta.
- Nykyiset StatusBadge-mitat, paino, riviväli; puuttuva KPI aina Ei saatavilla (todellinen0 säilyy0).
- Nykyiseen shadcn Alertiin koostettu Feedback esittää olemassa olevat tallennus-/latauspalautteet samalla tavalla. Puuttuva/error-kutsu säilyttää alert-roolin ja onnistuminen status-roolin. Ei uusia toasteja, uusia POSTeja tai hukkuvia virheitä.
- CRM:n yleinen datavirhe ja tyhjä yrityshaku käyttävät nykyistä ViewState-komponenttia. Suodattimien tyhjennys ja uudelleenyritys ovat tavallisia linkkejä; eivät aktivoi myyntiä.
- Työtilan natiiveilla lomakekontrolleilla ja painikkeilla sama44pxvähimmäiskorkeus ja6pxkulma; textarea vähintään96px; taulukoissa yhteinen tiivis tekstikoko. Select- ja checkbox-semanttiikka säilyy, ei uutta client-komponenttikerrosta. Tyylit rajattu .gh-workspace-content-alueelle, ei portaalin ulkoasun uusimista.
- Alasivunavigaatiot CRM/kaupallinen/ajanjakso käyttävät yhteisiä kosketuskohteita, rajoja ja nykyisen sivun korostusta. Oikeussuodatusta tai kohdejoukkoa ei muuteta.
- INK#111111,SIGNAL RED#C9282D,GHOST#F7F4EF,BONE#E6DFD5 säilyvät samoina molemmissa teemoissa. Päätoiminnon punainen käyttää valkoista tekstiä myös tummassa teemassa. Erillinen --gh-link tummaan teemaan säilyttää tekstilinkkien luettavuuden; linkkikontrastia ei ratkaista muuttamalla brändiväriä. Montserrat/Anton ja olemassa olevat fonttilataukset säilyvät.

## Ei muutettu / auditoinnin avoimet asiat

Ei tietokantatauluja, migraatioita, avaimia, deps/lockfilea, rooleja, RLS:ää, Authia, tallennuskäsittelijöitä tai tuotantoasetuksia. shadcn/ui-primitivejä ei muuteta; nykyisiä komponentteja käytetään koostamalla. Ei markkinointitoimenpiteitä tai ulkoisia viestejä.

Edellisessä auditoinnissa havaittu `saved=true`-kuittauksen URL-pohjaisuus EI ratkea esityskerrosmuutoksella. Feedback ei luo uutta onnistumisen todentamismekanismia. Myöskään puuttuvan yritystietueen HTTP-status, live-skeeman puuttuva dokumentaatio tai tutkimusprosessin puuttuvat toiminnot eivät ratkea tässä. Niitä ei merkitä korjatuiksi ulkoasun perusteella.

## Testisopimus

- Olemassa oleva SQL-taustainen CRM-selainpolku tarkistaa uudet otsikot ja rekisteritilojen label/value-erottelun, varmennus-/tallennus-/historiaketjun edelleen alkuperäisten koodien avulla.
-1280/320px×vaalea/tumma: brändivärit semanttisesti riippumatta CSS:n minifioidusta hex-muodosta, oikean sisältölomakkeen input/select/button44px/6px, axe ja ylivuoto sekä kuvakaappaukset. Teeman mittaus tehdään uudelleenlatauksen jälkeen lopullisesta tilasta, ei värisiirtymän keskeltä.
- Yrityksen luonnin pysyvyyttä tarkistettaessa odotetaan ensin oikea palvelinredirect yrityskorttiin ennen reloadia; tallennusta ei katkaista kesken.
- Sanastotesti varmistaa ettei esitystila vaihda enum-arvoja tai tarkoita kontaktointilupaa. Täysi `test:release` testaa myös muiden moduulien sekä mobiilikuoren ja näppäimistöfokuksen regressiot.
- Kaikki paikalliset kuvat synteettisillä tiedoilla. Muuttunut kirjautunut Preview edellyttää oikeaa sovellusistuntoa; repositoryssa on vain loopback-testikäyttäjän alustus, ei dokumentoitua deployed-testitiliä. READY/live-login-sivu ei korvaa kirjautuneen näkymän testiä.

Suoritetut viimeisimmän commitin tulokset ja avoimet rajoitukset kirjataan PR:ään. Tuotantojulkaisu vaatii erillisen hyväksynnän.
