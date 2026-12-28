# DATA_PROTECTION_ASSESSMENT_V1

26.12.2026 UTC. Alustava tekninen tietosuoja-arvio; ei juridinen hyväksyntä, täydellinen DPIA tai vahvistus GDPR-vaatimustenmukaisuudesta. Rajaus, kohdecommit ja näyttörekisteri: [ympäristöauditointi](SUPABASE_ENVIRONMENT_AUDIT_V1.md).

**Kokonaispäätös: NO-GO henkilötietojen tuotantokytkentään.** Tietosuojan operatiivinen näyttö puuttuu. BLOCKED ei tarkoita todettua GDPR-rikkomusta; DECISION_REQUIRED ei tarkoita lakisääteisen velvoitteen siirtämistä pois rekisterinpitäjältä.

## 1. Tarkastusmatriisi

| ID | Tarkastuskohde | Tila | Näyttö / puuttuva päätös | Vastuuhenkilön rooli |
|---|---|---|---|---|
| DP-01 | Supabase tarjoaa julkisen DPA:n ja GDPR-ohjeen | PASS | Ensisijaiset lähteet luettu; ei todiste tämän organisaation sopimusnäytöstä | Tietosuojavastaava/juridinen |
| DP-02 | Tämän asiakkaan sopimusosapuoli, sovellettava DPA-versio ja sen soveltuminen osoitettu | BLOCKED | Ei organisaation sopimus-/tilitietoja. Julkisen DPA:n olemassaolo ei riitä | Juridinen + tilinomistaja |
| DP-03 | Rekisterinpitäjä/käsittelijäroolit ja käsittelyperusteet hyväksytty | DECISION_REQUIRED | Sisäisen ERP:n tarkoitus ei yksin määritä jokaisen tietoluokan perustetta | Rekisterinpitäjä |
| DP-04 | Todelliset henkilötietoluokat ja tietovirrat inventoitu | BLOCKED | Ei live-rivejä luettu, ei käsittelyselostetta; ehdokasskeeman luokat alla | Dataomistajat |
| DP-05 | Supabasen primary DB/Auth/Storage/backup-alue varmennettu | BLOCKED | Tarkka project region ja palvelukohtainen näyttö puuttuvat | Supabase-omistaja |
| DP-06 | Vercel-funktioiden oletusalue tunnistettu | PASS | Projektin asetuksen functionDefaultRegions [iad1]; dokumentoitu Washington, D.C., USA. Ei alueen muuttamista | Sovellusomistaja |
| DP-07 | Koko EU/ETA- ja kansainvälisten siirtojen malli hyväksytty | DECISION_REQUIRED | Ei oletusta EU-only-vaatimuksesta tai automaattisesta siirtohyväksynnästä. iad1 on arvioitava ennen kytkentää | Juridinen/tietosuoja |
| DP-08 | Tosiasiallinen nykyinen siirto Supabasesta Verceliin todistettu | BLOCKED | PR #2:ssa ei runtime-DB-integraatiota ja projektienv-lista tyhjä; historiallista/ulkopuolista käsittelyä ei voida poissulkea | Operointi |
| DP-09 | Alikäsittelijät ja kansainvälisten siirtojen oikeusperusta/TIA tarvittaessa arvioitu | BLOCKED | Julkinen listan laskeutumissivu luettu, mutta ei asiakaskohtaista versioluetteloa tai hyväksyntää | Juridinen |
| DP-10 | RLS:n vähimmän oikeuden toiminta ehdokasskeemassa | PASS | 133 paikallista SQL-tarkistusta; ei live-väite | Tietoturva |
| DP-11 | Live-RLS, exposed schemas, Auth-, rooli- ja grant-konfiguraatio | BLOCKED | Ei sopivaa hallittua read-only-yhteyttä | DB-omistaja |
| DP-12 | Tietoluokkakohtaiset säilytysajat, arkistointi, legal hold ja poistot | DECISION_REQUIRED | Ei hyväksyttyjä aikoja tai poistopolkua | Juridinen + dataomistajat |
| DP-13 | Rekisteröidyn oikeuksien prosessi ja palautuksen jälkeinen poistojen uudelleensovellus testattu | BLOCKED | Ei työnkulku-/palautustestinäyttöä | Operointi/tietosuoja |
| DP-14 | Tietosuojailmoitukset, käyttöoikeuspyynnöt ja offboarding | DECISION_REQUIRED | Määriteltävä tietoluokittain; sama kuin tekninen tilin deaktivointi ei riitä | HR/myynti/juridinen |
| DP-15 | Auditointi ja lokien minimointi määritelty ja testattu kokonaisuudessaan | BLOCKED | Ehdokas lokittaa rajattuja pääsynhallintamuutoksia; lokien retentio, luku/kieltotapahtumat ja DB-operaattorin attribuutio puuttuvat | Tietoturva |
| DP-16 | DPIA-tarpeen arviointi | DECISION_REQUIRED | Tietoluokat, käsittelyn laajuus ja riskit eivät vielä tiedossa; DPIA:ta ei julisteta automaattisesti vaadituksi tai tarpeettomaksi | Rekisterinpitäjä/tietosuojavastaava |
| DP-17 | Avaimia tai todellisia henkilötietorivejä ei julkaistu tämän auditoinnin mukana | PASS | Vain redaktoitua metadataa/ehdokasskeemaa; ei env pullia, JWT:tä, avainta tai asiakasexporttia |
| DP-18 | Vercel Authentication säilytetty | PASS | Projektin Authentication all luettu; ei oikeuksien heikennyksiä. Sovellus-RBAC:n korvike se ei ole | Sovellusomistaja |

## 2. Tietoluokat ehdokasskeemassa – eivät vahvistettu live-inventaario

| Ehdokasdata | Tulkinta | Tila | Vaadittava toimi |
|---|---|---|---|
| profiles.id/display_name ja Auth-identiteettisidos | UUID/linkitetty näyttönimi voi olla henkilötietoa; pseudonyymi tunniste ei tee aineistoa anonyymiksi | PASS, tekninen luokittelu | Rekisterinpitäjä vahvistaa tarkoituksen, ilmoituksen ja retention |
| memberships ja membership_roles | Henkilön organisaatio-/käyttöoikeussuhteet ja myöntämisajat | PASS, tekninen luokittelu | Roolimuutokset, offboarding, pääsyrekisterin säilytys |
| audit_logs.actor_id/subject_id/role_code/tapahtuma-aika | Käyttäjään yhdistyvä tapahtumahistoria; tietojen minimointi säilytettävä | PASS, tekninen luokittelu | Rajattu lokin luku, attribuutio, säilytys ja poistopoikkeusten perusteet |
| organizations.name | Voi olla yritysmetadataa tai henkilötietoa nimen käyttötavasta riippuen | DECISION_REQUIRED | Älä oleta automaattisesti ei-henkilötiedoksi |
| CRM-, laskutus-, palkka-, terveys- tai muut HR-tiedot | Tulevia mahdollisia tietoluokkia, ei hyväksyttyjä tauluja tässä ehdokkaassa | DECISION_REQUIRED | Hyväksy minimikentät ja käsittelyperusteet; älä siirrä oikeaa dataa testiin |
| Auth-emailit, IP:t, lokit, tukitiedot, varmistukset | Mahdollista palvelukäsittelyä skeeman ulkopuolella | BLOCKED | Projektin asetukset, lokikentät, retentio ja siirrot on inventoitava |

Olemassa oleva minimaalinen profiili ei ole HR-rekisteri, eikä tekninen ylläpitäjä saa HR-/talousoikeuksia automaattisesti. RLS-testin onnistuminen ei oikeuta kaikkia käyttötarkoituksia tai poista sovelluksen tietoturvavastuuta.

## 3. Sijainti ja siirrot

**PASS – julkisen lähteen sisältö:** Supabasen GDPR-ohjeen mukaan primary Postgres, Auth ja Storage sijaitsevat projektin ensisijaisessa alueessa. Alueet-ohje toteaa, ettei yleinen Europe-ryhmä ole nimenomaisen EU-alueen varmennus: ryhmä sisältää myös Lontoon ja Zürichin. Tarkka AWS-alue on varmennettava tilin metadatasta. Tämä ei todista käyttäjän ehdokasprojektin aluetta.

**PASS – julkisen DPA:n sisältö:** §6.1 sitoo primary-tietokannan ja sen varmuuskopioiden tallennuksen valittuun alueeseen, mutta erottaa palvelumetadatan, järjestelmälokit, telemetrian ja tukiaineiston, joita voidaan käsitellä muualla sopimuksen siirtoehtojen mukaisesti. §12 käsittelee kansainvälisiä siirtoja ja SCC-ehtoja niiden soveltamisedellytyksillä. Tämä raportti ei väitä, että kyseinen asiakas olisi dokumentoinut sopimuksen soveltumisen tai siirtomekanismin riittävyyden.

**PASS – Vercel-havainto:** iad1-default on USA:ssa. **DECISION_REQUIRED – vaikutus:** jos tuleva SSR-funktio noutaa henkilötietoa tietokannasta tähän laskentaan, myös tämä käsittely kuuluu alue-/siirtoarvioon, vaikka tietokanta olisi EU:ssa. Ei väitettä, että PR #2 jo siirtäisi tietoja: sen koodissa ei ole Supabase-asiakasta. Ei automaattista region-muutosta tämän katselmoinnin nojalla.

**BLOCKED:** CDN/cache-, loki-, backup-, palautus-, sähköposti-, analytiikka-, support- ja muiden integraatioiden tosiasialliset sijainnit/pääsyt jäävät näyttöä vaativiksi. “EU database” tai “Vercel Pro” ei ole valmis residency-/GDPR-todiste.

## 4. Tunnistetut poistamisen ja auditoinnin rajat

- **DECISION_REQUIRED:** profiles → auth.users ja muut RESTRICT-viitteet estävät viittausketjun suoran poiston. Tämä tukee referenssieheyttä, mutta hyväksyttyä rekisteröidyn poistopolitiikkaa ei ole. Organisaation `active=false` ja jäsenyyden `suspended` estävät käyttöä, eivät poista henkilötietoa.
- **BLOCKED:** ei testattua yhteensovitusta lakisääteisen säilytyksen, poistopyynnön, legal holdin ja backup-palautuksen jälkeisen aineiston kanssa. Säilytysvuosia ei keksitä tässä.
- **DECISION_REQUIRED:** audit_logs on sovellusasiakkaalle append-only, ei DB-omistajalle. actor_id voi olla NULL operaattorimuutoksessa. Muuttumaton ulkoinen audit, lokin kattavuus ja attribuutio ratkaistava ennen liiketoimintakäyttöä.
- **BLOCKED:** live-lokien henkilötietosisältöä ja redaktointia ei luettu. Publiseen raporttiin ei tuoda function body -raakadumppia tai käyttäjälistaa; ne voivat sisältää salaisuuksia/henkilötietoa.

## 5. Hyväksyntänäyttö, joka tarvitaan

| Toimitettava näyttö | Tila nyt | Hyväksyjä |
|---|---|---|
| Projektin täsmällinen käyttötarkoitus, tietoluettelo ja käsittelyperusteet | DECISION_REQUIRED | Rekisterinpitäjä/dataomistajat |
| Sopimusosapuoli, sovellettava DPA-versio ja velvoitteiden täyttäminen | BLOCKED | Juridinen/tietosuoja |
| Tarkka Supabase-alue + Vercel-/muu käsittelyketju ja siirtomekanismit | BLOCKED | Pilviomistaja + juridinen |
| Hyväksytyt säilytys-, poistamis-, palautus- ja offboarding-prosessit | DECISION_REQUIRED | Juridinen/operointi |
| Oikean eristetyn Supabasen pääsyrajatestit ja palautusharjoitus vain synteettisellä datalla | BLOCKED | QA/DB-omistaja |
| Tietosuojavastaavan nimetty hyväksyntä ja päivämäärä | BLOCKED | Tietosuojavastaava |

## Lähteet (luettu 26.12.2026 UTC)

- [Supabase GDPR ja jaettu vastuu](https://supabase.com/docs/guides/security/gdpr-compliance).
- [Supabase alueet](https://supabase.com/docs/guides/platform/regions).
- [DPA, erityisesti §§2–4, 6.1 ja 12](https://supabase.com/legal/customer-resources/data-processing-addendum).
- [Alikäsittelijäluettelon laskeutumissivu](https://supabase.com/legal/customer-resources/subprocessor-list): sivu viittaa erillisiin listoihin; se ei yksin todista jokaisen alikäsittelijän sijaintia tai asiakkaan hyväksyntää.
- [Vercel-funktioiden alueet](https://vercel.com/docs/functions/configuring-functions/region) ja E5:n live-projektiasetusten rajattu luku.
- Repon kaksi ehdokasmigraatiota ja [tietosanasto](DICTIONARY.md). Ei live-henkilötietoa tai ulkoista SQL-muutosta tässä työssä.
