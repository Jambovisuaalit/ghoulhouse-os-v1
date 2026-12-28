# GhoulHouse UI – brändi- ja komponenttisopimus

## Lähde ja rajaus

Pohja: kuuden valikon toteutus PR #32, `feat/gh-os-six-menu-navigation-v1`, d57a21c4f9ce24d244cd4dbc272e829bdf610a72. Jatkohaara `feat/gh-os-brand-consistency-v1`, katselmointikohde sama navigaatiohaara. PR #29:n myöhempi CRM-evidenssityö ei ole tämän pohjan osa: tätä työtä ei esitetä kaikkien keskeneräisten julkaisuehdokkaiden yhdistelmänä. Sen yhdistämisessä säilytetään molempien muutokset erillisessä julkaisutestissä. Tuotantoa, ympäristömuuttujia tai tietokantaa ei muuteta.

## Brändivärit ja kontrasti

| Pysyvä bränditoken | Väri | Käyttö |
|---|---|---|
| INK / --gh-ink | #111111 | Sivupalkki, tumma perusta, vahva neutraali toiminto |
| SIGNAL RED / --gh-red | #C9282D | Harkittu ensisijainen toiminto ja nykyisen kohteen korostus |
| GHOST / --gh-ghost | #F7F4EF | Vaalea sivupohja ja punaisen toiminnon teksti |
| BONE / --gh-bone | #E6DFD5 | Vaalea rajaus/toissijainen pinta, tumman teeman kontrasti |

Näitä neljää ei vaihdeta tummassa teemassa eri väreiksi. Semanttiset --gh-bg/surface/text/muted/action/link/focus/success/warning/danger/info voivat mukautua teemaan. SIGNAL RED -painikkeen teksti on GHOST kummassakin teemassa. Tumman pinnan linkki/fokus käyttää vaaleampaa erillistä semanttista väriä, ei muuta brändin punaista vaaleanpunaiseksi. Vihreä/keltainen tilapalaute ei ole uusi brändin pääväri. Tilan merkitys on aina tekstinä, ei vain värillä.

Montserrat säilyy operatiivisen käyttöliittymän fonttina. Anton on logossa ja erillisissä brändiotsikoissa, ei tiheissä taulukoissa tai lomakekentissä. Ei fonttilatauksen tai fonttikirjaston muutosta.

## Komponentit

- Native- ja shadcn-kontrollit jakavat nykyisen työtilan semanttiset tokenit. Kontrollin vähimmäiskorkeus 44px, kulma 6px; kenttä 1px kontrastirajauksella, vähintään 96px textarea, näkyvä fokus, erotettavat disabled/invalid-tilat.
- Nykyistä shadcn `Button`-varianttia käytetään sellaisenaan. `src/components/ui/*` ja calendar-lähteitä ei muokata. Legacy-koodi ei saa yleistä globaalia väriohittajaa.
- Vanhat natiivit submit-painikkeet käyttävät yhteistä neutraalia action/on-action-paria; vain nimenomainen `data-intent="primary"` (esimerkiksi yrityksen luonti) ja valmiin komponentin primary-variantti käyttää punaista. Sivupalkin auki-/kiinnipainikkeita ei muuteta punaisiksi tallennuspainikkeiksi.
- Taulukoissa sama otsikkorivi, soluvälit, numerotypografia, rivin hover/focus-within ja alleviivatut tietuelinkit. Vaakavieritys säilyy olemassa olevassa taulukkokääreessä; sarakkeita tai valintoja ei poisteta.
- Otsikoiden koko/tiheys ja lomakelabelien vahvuus vakioidaan vain autentikoidun työtilan ja auth-kortin sisällä. Mobiilissa pienempi sivuotsikko; kontrollit eivät pienene alle44px.
- Nykyinen StatusBadge saa yhden mitoituksen ja rivittyvän tekstin. Pitkä suomenkielinen tila ei leikkaudu. Ei uutta rinnakkaista badge-järjestelmää.

## Suomenkielinen tilasanasto

| Tallennettu arvo | Näkyvä nimi | Merkitys |
|---|---|---|
| EPÄSELVÄ | Tarkistettava | Kelpoisuutta ei ole varmennettu |
| HOLD | Seurannassa | Ei automaattista lupaa kontaktoida |
| ESTO | Yhteydenottokielto | Aktiivinen kontaktointi estetty |
| OK | Tarkistettu | Tämän tarkistuksen tulos; ei ohita ajantasaista hyväksyntä-/RLS-porttia |

Lomakkeiden option value -koodit, pyyntöparametrit, statuskone, validointi ja tietokanta-arvot säilyvät samoina. Vain teksti/taulukon esityshaku käyttää suomenkielisiä nimiä. Hyväksyttyä tarjousta ei nimetä allekirjoitetuksi sopimukseksi eikä tarkistettua yritystä automaattisesti myyntikelpoiseksi.

## Varmennus

Uusi selainregressio tarkistaa laskennalliset neljä väriä sekä vaaleana/tummana 320/1280-koossa, 44px kontrollit, 6px kulmat, Montserrat-fontin, punaisen ensisijaisen painikkeen/GHOST-tekstin, ylivuodon ja axe-rikkomukset. Kuvakaappaukset ovat synteettisestä paikallisajosta. SQL-taustainen yrityspolku tarkistaa käännetyn tilamerkinnän, ja vanhat statuskoodiin perustuvat tallennus/hyväksyntä/estotestit säilyvät.

Lopulliset build/typecheck/lint/unit/integration/E2E- ja GitHub-tulokset sidotaan PR:n julkaistuun SHA:han, ei ennakoida PASSiksi. Live-Previewn muuttuneet näkymät tarvitsevat hyväksytyn haarakonfiguraation ja sovellusistunnon; pelkkä Vercel-suojaus tai READY ei todista kirjautunutta käyttöä. Ei tuotantojulkaisua tässä työssä.
