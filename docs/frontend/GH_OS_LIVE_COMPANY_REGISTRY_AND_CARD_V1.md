# Yritysrekisteri ja yrityskortti

Kanoninen tietolähde on `public.crm_companies`. Rekisterin lukeminen tapahtuu kirjautuneen palvelinasiakkaan kautta aktiivisen organisaation ja `sales.read`-oikeuden perusteella. RLS säilyy. Tarkka yritysmäärä ja suodatettu tulosmäärä haetaan eri laskureilla; nimi + ID -järjestys, 50 riviä sivulla. Tutkimusvarannon lähderivejä ei lasketa yrityksiksi.

Yrityskortti yhdistää tallennetut perustiedot ja tarkistustilat, `crm_contacts`, `crm_contact_history`, `sales_opportunities`, `sales_pipeline_stages`, `company_events`, `sales_tasks`, `commercial_offers`, `commercial_offer_approvals` ja `commercial_contract_drafts`. Puuttuvan lähteen tietoja ei näytetä nollana tai vahvistettuna. Sisäinen hyväksyntä ei tarkoita asiakkaan hyväksyntää; sopimusluonnos ei tarkoita allekirjoitusta tai maksua.

Vastuuhenkilön nimen lukemiseen tarvitaan migraatio `gh_os_company_registry_owner_labels_v1`: rajattu RPC palauttaa vain aktiivisen lukijan salliman organisaation pyydettyjen yritysten vastuuhenkilöiden näyttönimet, ei käyttäjäprofiileja tai sähköposteja. Ei CRM-tietojen muutoksia eikä uusia kontaktointioikeuksia. Julkaise migraatio ennen uutta käyttöliittymää. Puuttuvan RPC:n aikana käyttöliittymä ilmaisee nimien saatavuusvirheen eikä poista yritysrivejä.

Testit: `npm run db:test`, `npm run db:types:check`, `npm run test:company`, `npm run test:auth`, `npm run test:commercial` ja selainpohjaiset yritys-/kaupallisen työn E2E-testit testifixtuureilla. Tuotannossa tarkista kirjautuneena yritysrekisterin määrä, viimeinen sivu, vastuuhenkilön nimi, aikaleima ja yrityskortin lähdeosioiden tila. Älä käytä tuotannon asiakastietoja testikirjauksiin.
