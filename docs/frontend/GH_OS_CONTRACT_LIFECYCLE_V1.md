# Sopimusluonnokset ja tilaseuranta

Hyväksytty ja ajantasainen tarjous muunnetaan edelleen olemassa olevalla `gh_commercial_contract`-toiminnolla muuttumattomaksi sopimusluonnokseksi. Sisäinen hyväksyntä ei merkitse asiakkaan hyväksyntää, allekirjoitusta tai maksua. Vanhentunut tarjous ei kelpaa luontiin.

Uusi `commercial_contract_events` tallentaa erillisen, vain lisättävän tilahistorian: Luonnos (alkuperäinen tietue) → Lähetetty → Hyväksytty → Aktiivinen → Päättynyt. Tietokanta sarjallistaa muutokset sopimusrivin lukolla, estää ohitukset ja tarvitsee oikean organisaation aktiivisen johdon käyttöoikeuden. Jokainen siirtymä edellyttää HTTPS-todennelinkkiä, kuvausta ja ihmisen tekemän tarkastuksen nimenomaista vahvistusta. Allekirjoituksen automaattista tilaa ei päätellä; alkuperäistä PDF:ää ei kirjoiteta uudelleen.

Tilahistoria näkyy sopimusnäkymässä, nykyinen tila yrityskortissa. Malli ei lähetä sopimuksia, avaa asiakkuuksia, merkitse maksua tai allekirjoita asiakkaan puolesta. Tuotannossa ei luoda testitarjouksia, sopimuksia eikä todisteita.
