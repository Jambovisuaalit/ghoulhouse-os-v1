# Operatiivinen Kanban-myyntiputki

## Nykytilan päälle

Pohja: tuotantoon jo hyväksytty 225c5a0 (johdon työpöytä, PR #52), ei uusi CRM. Nykyisen mainin sales/pipeline-view, sales_opportunities, sales_pipeline_stages, sales_stage_transitions ja company_events säilyvät. Ei migraatiota tai tietokantakirjoituksia tuotantoon. Ehdokas riippuu PR #52:n lähdekoodista, jotta tuotantoon julkaistu työpöytä ei katoa myöhemmässä yhdistämisessä.

Reitit `/workspace/sales/kanban` ja vanha `/workspace/sales/pipeline` käyttävät samaa näkymää. Näytetään yritysrekisterin nimi, myyntimahdollisuus, arvioitu kuukausiarvo (EUR, ei sopimuksen kokonaisarvo), vastuuhenkilön sallittu nimi-RPC ja seuraava toimenpide. Puuttuva arvo tai nimi ei muutu nollaksi tai keksityksi henkilötiedoksi.

## Siirtyminen

- Kortin näppäimistöllä käytettävä lomake näyttää organisaation konfiguraation sallitut aktiiviset kohdevaiheet. Ei arvattuja vaihenimiä tai automaattisia myyntipäätöksiä; raahaus ei ole edellytys siirrolle.
- sales.read vaaditaan sivulle ja sales.update muutokseen, oma vastuu ja tämänhetkinen kelpoisuus edelleen vaaditaan. Estetyt avoimet mahdollisuudet eivät näy aktiivisina kortteina. Kontaktoitu/HOLD-seurantajono säilyy erillään kvalifioiduista mahdollisuuksista ja arvosummista.
- Sama olemassa oleva `/workspace/crm/revenue/save` käsittelijä palvelee sekä Kanbania että vanhaa tietue-editoria. Palvelin tarkistaa autentikoidun henkilön, oman tietueen, aktiivisen kohdevaiheen ja lähde→kohde-konfiguraation.
- Kanbanin lomake sitoo siirron kortin stage_id- ja updated_at-versioon. Lopullinen UPDATE käyttää AINA palvelimelta luettua stage_id+updated_at-ehtoa, myös vanhasta editorista kutsuttaessa. Muuttunut korttiversio / välissä tallennettu muutos antaa 409-konfliktin ilman onnistumisväitettä tai muutosta. Vanha editori ei lähetä renderöintiversiota; sille suoja kattaa palvelinluvun ja kirjoituksen välisen ajan.
- Tietokannan olemassa olevat triggerit tarkistavat siirtymäkonfiguraation, jäsenyyden, aktiivisen vaiheen, hyväksynnän/kelpoisuuden ja seuraavan toimenpiteen. RLS suojaa suoria API-pyyntöjä. Palvelimen esitarkistus ei korvaa tietokannan rajoja.
- Olemassa oleva company_audit-triggeri tallentaa vanhan ja uuden vaiheen sekä toimijan saman UPDATE-transaktion aikana. Auditointikirjoituksen epäonnistuminen peruu koko päivityksen. Ei toista historiataulua tai erillistä ei-atomista lokikirjoitusta.
- Kanbanista tallennus palauttaa putkeen, päivitettyyn korttiankkuriin. Vahvistus näkyy, kun paluun tietue on putkessa. Virheessä ei näytetä onnistumista. Paluuparametri sallii vain kiinteän Kanban-polun ja vain mahdollisuuspäivitykselle, ei mielivaltaista redirectia.

## Vaihehistoria ja kattavuus

Kortilla viisi viimeisintä haetusta historiasta tunnistettua vaihetapahtumaa ja aikaleimat; täysi yrityshistoria säilyy korttilinkin takana. Muut seuraavan toimenpiteen tai omistajan päivitykset eivät näyttäydy vaihesiirtoina.

Yhteinen historiahaku kattaa enintään 1000 uusinta company_events-muutosta näytettyihin mahdollisuuksiin. Rajauksesta kerrotaan; tyhjä osajoukko ei väitä koko historian puuttumista. Virheellinen/väärän organisaation historia ei renderöidy, vaan näytetään latausvirhe. Lähteessä puuttuvan historiallisen vaihenimen tilalla lukee Vanha vaihe.

Putkessa enintään 200 viimeksi päivitettyä mahdollisuutta, summat/määrät ovat vain näkyvien korttien osajoukko. Vaihe- ja siirtymäluetteloiden täydellisyys varmennetaan exact-countilla, jottei katkaistua prosessia tarjota täydellisenä. Kelpoisuushaku rajattu näytettyihin ID:ihin (ei aiempaa globaalia 2000 mahdollisuuden rajaa). Jokainen haku nykyisen organisaation pyyntökohtaisella SSR-clientilla, ei service-rolea tai globaalia tietovälimuistia.

## Suoritusnäytön lähteet

- `tests/company/opportunity-transition.test.ts`: oikea eristetty PostgreSQL-moottori, SDK ja loopback REST/Auth. Sallittu ja kielletty päivitys, suora API, väärä organisaatio/identiteetti, puuttuva oikeus, tyhjä seuraava toimi, epäaktiivinen vaihe, vanhentunut lomake, väliin tuleva SQL-commit, auditointivirheen rollback ja opt-out.
- Väliin tuleva commit simuloidaan deterministisesti ennen PATCHia. Ei väitettä oikean Supabase/PostgRESTin natiivista rinnakkaisuusajosta.
- `tests/company/workflow.spec.ts`: olemassa olevan tutkimus→hyväksyntä→mahdollisuus→Kanban-siirron laajennus: kaikki korttitiedot, tarjottu kohde, paluu/vahvistus, pysyvyys reloadissa, historia aikaleimalla, 409 uusinnalle, väärennetty kohde, markkinointikiellon vaikutus. 1280/320px × light/dark axe- ja ylivuototarkistus.
- Testit ovat vain synteettisessä eristetyssä tietokannassa. Live-kirjautunut Preview edellyttää oikeaa sovellusistuntoa; README/CONTRIBUTING/testifixtuurit eivät sisällä dokumentoitua deployed-testikäyttäjää. READY tai kirjautumissivun näkeminen ei ole tämän ketjun hyväksyntä.

Lopulliset suoritetut tulokset ja head-commit ovat PR:n testiraportissa. Tuotantoon yhdistäminen/julkaisu ei kuulu tähän muutokseen.
