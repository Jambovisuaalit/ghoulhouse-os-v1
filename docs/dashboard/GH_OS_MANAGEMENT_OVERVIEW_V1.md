# Johdon operatiivinen työpöytä

Nykyisen `/workspace`- ja `/workspace/dashboard/management`-näkymän täydennys, ei rinnakkainen dashboard. Ei migraatiota, uusia rooleja tai tuotantokirjoituksia.

## Mittarisopimus

| Mittari | Lähde | Rajaus |
|---|---|---|
| Kontaktointikelpoiset prospektit | crm_contactable_companies | Näkymän nykyhetken yritysmäärä, ei paikallista kelpoisuuden uudelleentulkintaa |
| Yhteydenotot | crm_contact_history, kind contact/followup | Suomen kalenterikuukausi lukuhetkeen, ei tulevia tapahtumia eikä uniikkien tavoitettujen yritysten määrä |
| Toteutuneet tarvekartoitukset | Ei kytketty | Ei saatavilla; myyntivaihe/tapaamisvaraus ei todista kartoitusta. Nykyisestä mainista puuttuu strukturoitu toteutumisrekisteri |
| Avoimet tarjoukset | gh_finance_overview / commercial_offers | Olemassa oleva koonti: uusin tarjousversio per avoin mahdollisuus ilman hyväksyttyä sopimusta. Ei toimitusmäärä eikä asiakkaan hyväksyntä |
| Voitetut kaupat | sales_pipeline_stages.outcome=won → sales_opportunities | Nykyinen voitetuksi luokittelu, ei siirtymätapahtumien määrä, asiakkaan hyväksynnän tai maksun todiste. Ei päätellä koodeista/etiketeistä |
| Allekirjoitettu sopimuskanta | gh_finance_overview / commercial_contract_signatures | Olemassa olevan funktion varmennetut hyväksytyt/aktiiviset sopimukset, tarjouksen nettoarvo. Ei tilauskannan aikajaksotusta tai kirjanpidon liikevaihtoa |
| Kassatilanne | Ei varmennettua pankki-/kassasaldolähdettä | Ei saatavilla. Maksetut laskut eivät kerro pankkitilin saldoa |
| Stripe-laskut merkitty maksetuksi | gh_finance_overview / varmennettu laskusnapshot | Kuukauden lähdemaksupäivän mukainen summa sis. ALV, ei pankkitäsmäytystä tai kirjanpidon liikevaihtoa. Puuttuva snapshot → ei saatavilla |

Jokainen kortti näyttää lähteen ja onnistuneen lähdeluvun ajan Suomen ajassa. Stripe näyttää erikseen snapshotin alkuperäisen captured_at-ajan: vanha aineisto ei muutu tuoreeksi sivun latauksella. Kassalle ja kartoittamattomalle lähteelle ei luoda tekaistua päivitysaikaa. Lukuhetki EI ole lähderivin muokkausaika. Näkymä ei päivity automaattisesti; natiivi Päivitä tiedot -linkki tekee uuden SSR-haun, ei pelkkää asiakasreitittimen välimuistista siirtymistä.

## Rajat ja virhetilat

- Käytetään olemassa olevaa varmennettua pyyntökohtaista Supabase SSR -asiakasta (no-store) ja aktiivista organisaatiota. Ei service-rolea, avaimia tai henkilötietojen dumppausta.
- management.read tarvitaan koontiin; sales.read tarvitaan CRM-lukuihin. Puuttuva myyntioikeus EI muutu RLS:n tyhjän vastauksen kautta nollaksi. Olemassa oleva gh_finance_overview sallii johdon talouskoonnin; oikeuksia ei laajenneta tässä työssä.
- Tietokanta-/RPC-virhe, puuttuva exact count, vajaa/väärän organisaation vastaus, epäkelpo koonti → ei saatavilla, ei nollaa. Onnistunut tyhjä tietokantatulos → todellinen 0.
- CRM-määrät käyttävät täsmällistä tietokantalaskentaa ja yhtä tarkistusriviä, eivät listan sivun pituutta. WON-vaiheluettelo tarkistetaan kokonaiseksi; yli 500 luokitusta ei summata osittain.
- Koonti koostuu erillisistä samanaikaisista luvuista, ei yhdestä transaktionaalisesta koko liiketoiminnan snapshotista. Aikaleimat ovat korttikohtaisia. Vain EUR; euromäärien nykyinen RPC-sopimus säilyy.
- Ei laskentaa oletusprosenteista, tavoitteista tai demodatasta. Ei mitään kirjoituksia tai kaupallisten hyväksyntäsääntöjen muutoksia.

## Varmennus

`npm run test:auth` sisältää neljä uutta SDK/protokolla- ja aikarajatestiä. `npm run test:company` sisältää eristetyn PostgreSQL-koonnin testin: oikeat tyhjät määrät, puuttuva kassalähde, organisaatioraja, myyntioikeuden poistuminen ja koonnin osittainen käyttökatko.

`tsx scripts/auth-e2e.ts --role-home` sisältää uuden selaintestin: arvot ja lähdeajat, 1280/320 px, vaalea/tumma teema, axe, ylivuoto, päivitys, tietokantavirhe ja oikeuksien muutos. Kaikki fixtuurit ovat synteettisiä ja loopback-rajattuja, eivät Supabase Auth/PostgREST -live-varmennus. Testikuvat eivät ole tuotantodataesityksiä.

Live-käyttö edellyttää kirjautunutta sovelluskäyttäjää ja olemassa olevia kohteen tauluja/RPC:tä. Pelkkä READY Preview tai onnistunut fixture ei varmista live-tietojen täydellisyyttä tai kassasaldoa. Loppuraportti/PR erottelee toteutuneet ajot ja avoimet lähteet.

Kokonaisregressiossa korjattiin lisäksi mainista periytyvä kaupallisen selaintestin vanha varoitusteksti ja testiadapterin puuttuva commercial_contract_signatures-lukulähde. Testi vaatii edelleen todentamattoman allekirjoituksen sekä muuttumattoman PDF:n / ei-maksuvahvistuksen varoituksen. Sovelluksen kaupallista logiikkaa ei muutettu.
