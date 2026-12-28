# Henkilökohtainen varmennettu myyntijono

## Rajattu jatkototeutus

Pohja nykyinen tuotanto 7799fef / operatiivinen Kanban (PR #53). Sama `/workspace/crm/queue`, ei uutta rekisteriä, rinnakkaista jonon kopiota tai myyjän kirjautumisen ohitusta.

Jono käyttää olemassa olevaa `crm_personal_sales_queue`-näkymää. Näkymä tarkistaa `assigned_to=auth.uid()` ja nykyisen `gh_crm_ready`-kelpoisuuden: hyväksyntä, ICP ja estot säilyvät tietokannan rajoina. Palvelin tarkistaa lisäksi todellisen henkilön `sales.read`-oikeuden ja saman userId:n. Jokaisen rivin organisaatio, vastuullinen, OK-status ja ICP 100 validoidaan. URL-parametri ei valitse myyjää. Käyttöliittymän oma nimi luetaan vain oman varmennetun profiilin kautta; nimi ei ole valtuutusavain.

Jonossa vain omat aktiivisesti kelpoiset yritykset. HOLD-, ESTO-, hyväksymättömät, vastuuttamattomat tai toiselle myyjälle osoitetut tietueet eivät saa täyttää tavoitelaskuria. Kielto tai hyväksynnän vanheneminen poistaa yrityksen seuraavassa tietokantahaussa; käyttöliittymä ei itsessään uusi lupaa. Tallennuspalvelut tarkistavat oikeudet/kelpoisuuden edelleen erikseen.

## Järjestys ja työskentely

Tietokannan `priority_rank`: myöhässä → tänään → tuleva määräaika → kirjattu seuraava toimi → täsmennettävä toimi. Saman ryhmän sisällä `queue_priority` (1 korkea,2 keskitaso,3 matala,NULL määrittelemätön), sitten seuraava määräaika,NULL viimeisenä, yritysnimi ja id. Sivutus50riviä tapahtuu järjestämisen jälkeen; ei selaimessa vain kulloisenkin sivun sorttausta.

Yrityksen seuraava toimenpide näkyy aina. Avoimen tehtävän otsikko näytetään erikseen, ettei se piilota sovittua yrityskohtaista toimea. Yrityslinkki avaa nykyisen kortin, jossa kirjaaminen tapahtuu nykyisillä tallennusreiteillä. Lähteet ja lukuhetki näkyvät; natiivi Päivitä jono -linkki tekee uuden SSR-haun. Ei automaattista yhteydenottoa tai 100 kohteen keinotekoista täyttöä.

## Henkilökohtaiset tavoitteet ja käyttöönotto

Pyydetty operatiivinen suunnitelma: **100 varmennettua jonokohdetta /20päivittäistä yhteydenottoa**. Tavoite ei tarkoita, että kohteet olisi jo varmennettu, vastuutettu tai kontaktoitu.

Tuotannon henkilösidonta on tehtävä todelliseen profiili-UUID:hen ja aktiiviseen organisaatiojäsenyyteen. Julkiseen repositorioon ei tallenneta työntekijän henkilötietoja, UUID-arvauksia tai nimellä pääteltyjä oikeuksia. Sovellus näyttää nämä luvut vain, kun nykyisessä `sales_targets`-lähteessä on vastaavat voimassa olevat yksiselitteiset omat rivit:

| metric_code | target_value | Kohde |
|---|---:|---|
| verified_company_queue |100| Nykyinen aktiivinen organisaatio + varmennettu myyjän profiili-ID |
| daily_contacted_companies |20| Sama organisaatio ja henkilö |

Tavoiterivien `period_start`/`period_end` pitää kattaa suunniteltu ajanjakso. Tälle tehtävälle ei ole annettu voimassaolon päättymispäivää; sitä ei keksitä. Ensimmäisen rivin mittari on yritysmäärä, jälkimmäinen tässä nykyisessä sovellussopimuksessa **yhteydenotto-/seurantatapahtumien määrä**, ei uniikkien yritysten tai vastausten määrä. Päivittäinen toteuma rajataan toimijaan, organisaatioon ja Suomen tämän päivän alkuun→lukuhetkeen; tulevia tapahtumia/history/opt_out-rivejä ei lasketa. Poikkeama `daily_contacted_companies`-koodin nimen ja tapahtumamittarin välillä kerrotaan käyttöliittymässä, ei vaihdeta historiallista KPI-merkitystä vaivihkaa.

Puuttuva, virheellinen, päällekkäinen, vieraan henkilön tai vanhentunut tavoite näyttää puuttuvan tavoitteen. Lähdevirhe ei muutu 0:ksi,100:ksi tai20:ksi. Käyttöliittymä näyttää jäljellä olevan määrän vain varmennetuista tavoite- ja toteuma-arvoista. Jonotavoite kuvaa varannon tavoitetta; käytön aikana yhteydenotto voi viedä yrityksen HOLDiin ja pienentää varantoa.

### Täsmälliset avoimet aktivointiehdot

- Tarkistettava kohteen käyttäjäprofiili, aktiivinen jäsenyys ja nykyiset oikeudet hallitulla kohde-SQL-yhteydellä. Tässä istunnossa löytyi vain toisen projektin Supabase-connector, jota ei käytetty.
- Tarkistettava `sales_targets`-lähteen oikea live-skeema/rajoitteet. Sovellus käytti sitä jo ennen tätä tehtävää, mutta sitä EI ole repositorion15migraation tai generoitujen tyyppien määrittelyissä. Tässä työssä ei luoda arvaamalla samannimistä taulua eikä uutta rinnakkaista tavoiterekisteriä.
- Tarkistettava olemassa olevat tavoiterivit, ajanjakso ja henkilösidonta. Jos puuttuvat, hyväksytettävä vain tarvittavat100/20-rivit oikealle henkilölle; idempotentti kirjoitus suunnitellaan vasta todellisten unique-/audit-/oikeusrajojen mukaan. Tässä ei ajeta tuotantokirjoituksia, vaihdeta oikeuksia tai yritysten vastuita.

## Testausnäytön rajat

Uusi `tests/company/personal-queue.test.ts` käyttää oikeaa eristettyä PostgreSQL-moottoria ja SDK:ta jonoon/kelpoisuuteen.106hyväksyttyä synteettistä yritystä testaa täsmällisen määrän,3sivua, globaalin priorisoinnin, UID/RLS-eristyksen, puuttuvat oikeudet, jäsenyyden keskeytyksen, estot ja vastuun poiston.100/20-tavoitelähde on protokollafixtuuri: ei näyttö tuotantotavoitteiden aktivoinnista. Virheelliset/ristiriitaiset tavoitteet ja puutteelliset rivit testataan erikseen.

Selaintesti käy tutkimuksesta hyväksyntään ja henkilökohtaiseen jonoon. Tarkistaa nimen oman profiilin kautta,1/100,0/20,URL-manipulaation eston, lähdeajan ja4teema–näyttökokoyhdistelmää. Kuvissa vain synteettiset tiedot. Ei henkilöstön oikeuksia muuttavaa migraatiota eikä tavoitedatan tuotantosiementä.

Live-Preview tarvitsee oikean sovellusistunnon. Dokumentaatio sisältää vain paikalliset kertakäyttöfixtuurit, ei julkaistun ympäristön testitunnusta. Testitulokset ja ehdokascommit raportoidaan PR:ssä erillään live-aktivoinnista.
