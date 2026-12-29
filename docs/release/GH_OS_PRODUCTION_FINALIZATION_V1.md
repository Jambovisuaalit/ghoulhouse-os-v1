# GH_OS_PRODUCTION_FINALIZATION_V1

26.12.2026. Julkaisuhaara `release/gh-os-production-finalization-v1`, lähtö PR #24 / `41cfb1dfe46bb6a5fce52f8b0e1e528760d61b74`.

## Päätös: NO-GO tuotantojulkaisuun

Tämä ei ole koko ERP:n valmistumishyväksyntä. Kohteena vain nykyinen `twrpjexrsicaifnleewa` ja Vercel `ghoulhouse-os-v1`. Ei uusia projekteja, tuotantojulkaisua, etämigraatioita, Auth-asetusmuutoksia tai tuotannon testidataa. Asennettuja migraatioita ei ajeta uudelleen eikä historiaa korjata taulujen lukumäärän perusteella.

**Käyttäjän vahvistama nykytila:** tuotannossa on 30 sovellustaulua ja kolme hyväksyttyä lisämigraatiota on asennettu. Vanha 13 taulun lähtötila ei ole nykytilaväite. Tämän istunnon työkalut eivät tarjoa kyseisen Supabasen hallittua SQL-suoritusta; muiden istuntojen yhteyden toimivuutta ei kiistetä. Vercelin yhteyslistaus ei ole Supabasen SQL-historia. Live-skeeman/ledgerin/tietokantafunktioiden vertailu ja tuotannon palautettava SQL-testi jäävät **BLOCKED**, eivät FAIL tai PASS. Saman taulumäärän paikallinen skeema ei todista live-yhteensopivuutta.

## Riippuvuudet ja yhdistämisjärjestys

GitHubin avoimista PR-tiedoista ja git-esi-isävertailusta:

| PR | Head | Base |
|---|---|---|
| #21 | `beeb7dde9691e3471da919faca2bd65625610290` | `release/production-implementation-v1`, tuotannossa havaittu `0e30cb4b92f9c69b015c9e86e6ef448aafbc7a1d` |
| #22 | `85287de1acbd2d2cbb5bb6b4b81d55b6c18bfdcf` | `release/gh-os-mvp-consolidation-rc1` |
| #23 | `b4745611d344ebbac99acc396f32a2e3ae157ac8` | `feat/commercial-persistence-v1` |
| #24 | `41cfb1dfe46bb6a5fce52f8b0e1e528760d61b74` | `fix/auth-password-reauthentication-v1` |

Turvallinen katselmointijärjestys pohjasta: #21 → #22 → #23 → #24 → tämä korjaushaara. Lehtien muutokset voi koota myös yhteen erikseen katselmoituun integraatiohaaraan, mutta yhtään tuotantohaaraa ei yhdistetty tässä. Pelkkä #24:n yhdistäminen auth-haaraan ei julkaise tuotantoa. Varmista yhdistettävyys uudelleen, kun jokin pohjahaara muuttuu. Vercelin main-asetus ja viimeisen tuotantojulkaisun release-haara eivät ole sama asia; tuotantohyväksynnän pitää nimetä todellinen commit ja julkaisutapa, ei vain PR-numero.

## Korjattu ohjelmistovirhe

Tarjousesikatselu käytti `Math.round(net * taxBasisPoints / 10000)` -liukulukupyöristystä. Sallituilla arvoilla yksikköhinta 954573800 senttiä, määrä 9475 ja vero 8071 korkopistettä aiempi esikatselu laski ALV:n 7299885969960 sentiksi, kun tietokannan versioitu bigint/half-up-politiikka laskee 7299885969961 senttiä. Uusi regressiotesti epäonnistui vanhalla laskennalla.

Uusi puhdas `previewLine` validoi alkuperäiset hinta/määrä/verorajat ja laskee veron BigInt-kertolaskulla ja kokonaislukupyöristyksellä. Lopputulos säilyy turvallisena JS-kokonaislukuna nykyisissä rajoissa. Vertailu ajetaan oikealla eristetyllä PostgreSQL-moottorilla kuudelle tapaukselle (mukaan lukien nolla, puolisentti, ääriarvo, 750 €/3 yksikköä) ja virhesyötteille. Tämä ei aktivoi hinnoittelua, verokantaa tai maksuehtoja. Virallinen tallennuslaskenta on edelleen alkuperäinen tietokannan RPC; SQL-migraatioita ei muuteta.

## Kaupallinen testi ja rollback

Olemassa oleva `supabase/tests/commercial/acceptance.sql` ajetaan eristetyssä tietokannassa BEGIN/ROLLBACK-transaktiossa. Se testaa hinnaston julkaisun, serverihinnan ja ALV:n, tarjousversion, hyväksynnän, vanhentuneen version estot, sopimusluonnoksen, idempotenssin, auditoinnin ja kieltorajat. Tässä lisätty tarkistus vertaa **kaikkien public-taulujen rivisisältöjä ennen ja jälkeen**; myös auditointitaulujen pitää palautua identtisiksi. SQL-fixtuuri sisältää paikallisia identiteettejä ja kiinteitä testitunnisteita: **sitä tai sen bootstrapia ei saa kopioida tuotantoon**.

Tuotantoon soveltuvaa positiivista SQL-testiä ei ajeta ilman oikeaa kohdeyhteyttä ja varmistettua transaktio-/roolisopimusta. Tuotantotesti ei saa kutsua ulkoisia sähköposti-/webhook-toimintoja, joiden sivuvaikutusta ROLLBACK ei peru. Valmistelun raja ei ole lupa muuttaa oikeita asiakasrivejä.

## 13 moduulin lähdekoodiin perustuva toteutusmatriisi

Alkuperäiset 13 nimeä lähteestä `src/app/foundation/sections.ts`. Autentikoidun työtilan reitit ovat hienojakoisemmat. Sama navigaatiokuori tai onnistunut mobiilitesti ei tarkoita liiketoimintatoimintojen valmistumista.

| Moduuli | Todellinen lähde / reitti | Toteutustaso ja puutteet |
|---|---|---|
| Työpöytä | `/workspace`, `crm_active_opportunities`, `sales_tasks`, CRM-jonon näkymä | Oikeisiin tietolähteisiin tehtävät SDK-kyselyt, henkilökohtaiset tehtävät ja rajatut myyntiarviot. MRR/laskutus/toteutunut liikevaihto puuttuvat, ei arvata. Live jää varmentamatta. |
| Myynti ja CRM | `/workspace/crm/*`, `/workspace/tasks`, `/workspace/sales/kanban` | Yritys-/kontaktirekisteri, hyväksyntä, tehtävät, tapahtumat, org-rajat ja sallitut vaihesiirrot on toteutettu. Osa vanhoista sales-alireiteistä sisältää yhä poiskytkettyjä lomakkeita. Drag/drop puuttuu; vaihdot toimivat lomakkeella. |
| Markkinointi | Ei toteutettua kampanjapalvelua | CRM:n kontaktointi-/markkinointiestot ovat oikea osa prosessia. Kampanjat, julkaisuautomaatio ja tulosmittarit eivät ole toteutettu moduuli. |
| Asiakkuudet | `/workspace/accounts/*` | Oikeussuojattu käyttöliittymä; asiakkuus-/palvelu-/sopimusseurannan pysyvä lähde puuttuu. Ei rinnakkaista rekisteriä, ei tulkita sopimusluonnosta asiakkuudeksi. |
| Tuotanto | `/workspace/production/*`, `/workspace/projects/*` | Näkymät, kalenterirunko ja pääsyrajat olemassa; projektien/tehtävien/toimitusten/materiaalien tallennus ja hyväksynnät puuttuvat. |
| Talous | `/workspace/finance/*` | Finance-rooliraja; Netvisor vain suunniteltu lähde. Laskutusta, toteutunutta liikevaihtoa ja tilikausiraportteja ei kytketty. |
| Henkilöstö | `/workspace/hr/*` | HR-oikeusraja ja näkymärunko; henkilöstön operatiivinen tallennuslähde puuttuu. Profiili/jäsenyys ei ole HR-rekisteri. |
| Koulutus | `/workspace/academy/*` | Aktiivinen jäsenyys, trainer-reitti estetty; ei koulutusten/suoritusten pysyvää lähdettä tai käyttöoikeusmallia. Ei täyttä navigaatiomoduulia. |
| Raportointi | `/workspace/reports/*` | Roolikohtaiset sivut; varsinaiset raporttitietolähteet ja viennit puuttuvat. Dashboardin rajatut myyntikyselyt eivät korvaa raportointijärjestelmää. |
| Dokumentit | `/workspace/commercial/*`, `/workspace/assets/*` | Tallennetun tarjouksen ja allekirjoittamattoman sopimusluonnoksen PDF on toteutettu. Materiaalikirjaston turvallinen lataus/tallennus/pääsynhallinta puuttuu. |
| Juridiikka ja vaatimustenmukaisuus | Kaupalliset sopimusluonnokset ja auditointitaulut | Ei juridista hyväksyntää, allekirjoitusta, velvoite-/säilytysprosessia tai omaa valmista moduulia. Kaupallisia ehtoja ei aktivoitu. |
| AI ja automaatiot | `/workspace/admin/automations` | Suojattu näkymärunko; ei ajettavaa työjonoa tai AI-integraatiota. Ei synteettisiä ajotuloksia. |
| Järjestelmänhallinta | `/workspace/admin/*`, `/workspace/organization/*` | Organisaatio-/jäsenyys-/rooliluettelo ja auditoinnin luku olemassa tietokantarajoilla. Tekninen telemetria ja hallinnan kirjoituspolut eivät ole toimivia. Tekninen rooli ei saa HR-/talousoikeuksia. |

Navigaatio-/mobiiliregressiot kattavat näiden olemassa olevat reitit 6 näyttökoossa ja 2 teemassa sekä puuttuvan oikeuden suoran URL-eston. Markkinoinnin/juridiikan/AI:n puuttuvaa erillistä reittiä ei merkitä läpäistyksi, vaan todetaan puuttuvaksi. Native Safari/iOS ja manuaalinen ruudunlukija eivät kuulu paikalliseen Chromium-axe-matriisiin.

## Live-portit ja frontend-julkaisu

1. **BLOCKED:** oikean kohteen skeema/ledgerin riippumaton luku. Käyttäjän vahvistamat 30 taulua ja asennetut versiot säilytetään lähtötietona, ei vanhaan baselineen palautusta tai arvattua repairia. Vertaa `supabase/migration-manifest.json`-tiedoston seitsemän SQL-version sisältöä, ei vain nimiä; sama versio/nimi ei todista funktioiden/grantien sisältöä.
2. **BLOCKED:** kirjautunut live-Preview-E2E. Selaimella ei ole sovelluskäyttäjää tai kirjautumisistuntoa, eikä salaisuuksia toimiteta keskusteluun. Julkinen lomake ja paikallinen SDK-fixtuuri eivät ole tämä hyväksyntä.
3. Nykyinen PR #24:n Preview on kytketty kanoniseen tuotanto-Supabaseen. Älä suorita siinä vapaasti kirjoittavia testejä tai pyydä henkilökohtaisia salasanoja keskustelussa. Tarvitaan hyväksytyt testitietueet/roolit ja hallittu ajopolku, jonka jäljet siivotaan turvallisesti. Kirjautumis-/sähköpostisivuvaikutukset eivät ole SQL-transaktiolla palautettavia.
4. Kokoa yksi tuotantohyväksyntä: nimetty lopullinen commit ja frontend-julkaisutapa, tarkastettu skeemavastaavuus sekä vain täsmälliset tarvittavat Auth/email/redirect-muutokset. Asennettuja migraatioita ei sisällytetä uutena ajona. Säilytä Vercel Authentication, RLS/RBAC, nykyinen kohde ja kulurajat.
5. Julkaisun jälkeen varmista ghoulhouse.app: kirjautuminen, aktiivinen jäsenyys, oikeusrajat, CRM-luku/tallennus, hyväksytty serverihintainen tarjous/PDF, riippumaton sisäinen hyväksyntä ja sopimusluonnos. Asiakkaan hyväksyntää tai allekirjoitusta ei päätellä sisäisestä hyväksynnästä.

## Palautus

- Ota ennen hyväksyttyä frontend-julkaisua talteen täsmällinen edellinen deployment ja siihen sidotut asetukset. Tässä viimeksi luettu tuotantocommit `0e30cb4...` ei yksin riitä palautuskomennoksi, jos julkaisu on muuttunut välissä.
- Varmista edellisen frontendin yhteensopivuus lisätyn skeeman ja tiukentuneiden hyväksyntärajojen kanssa. Tarvittaessa korjaa eteenpäin, älä pura suojausta.
- Kriittisessä virheessä käytä erikseen hyväksyttyä frontend rollback/promotea edelliseen varmennettuun julkaisuun. Älä DROP/ROLLBACK-migroi jo käytettyä kaupallista skeemaa tai poista auditointi-/asiakas-/tarjoushistoriaa.
- Tuotannon Auth-/email-/redirect-asetukset palautetaan vain jos niitä muutettiin ja aikaisempi arvo on tallessa turvallisesti. Tässä tehtävässä asetuksia ei muuteta.

## Suoritusnäyttö

Tarkat lopulliset paikallis- ja GitHub-tulokset sekä testattu SHA kirjataan PR:ään vasta valmistuneista ajoista. Vanhoja 41cfb1d:n vihreitä tuloksia ei siirretä tämän julkaisuhaaran hyväksynnäksi. SQL-testit tämän tehtävän aikana ovat vain eristettyä PostgreSQL:tä; tuotannon suoritustulosta ei ole.

Julkaisuportit voi toistaa nykyisillä työkaluilla komennolla `npm run test:release`. Se ajaa ensin tarkistukset ja yksikkö-/SQL-testit, sitten kolme production-buildin tekevää selainajuria peräkkäin ilman porttiristiriitaa. Tämä npm-script ei kutsu etä-Supabasea tai julkaise Verceliin eikä väitä live-hyväksyntää. Hosted-työnkulun package.json-polkuraja käynnistää nykyiset CI-portit, mutta uusi kaupallinen testi ja koko auth/UI-sarja ovat erikseen paikallisesti ajetut, ellei CI-loki osoita muuta.


---

## Live gate refresh — 2026-12-29 11:10 EET

This section supersedes earlier environment-availability statements in this document where the live read-only evidence below is newer. It is an evidence update only, not a GO decision or production authorization.

### Canonical GitHub and Vercel state

- Canonical repository: `Jambovisuaalit/ghoulhouse-os-v1`; branch `main`.
- Main commit at inspection: `89c0e4f11e3bb331250d7e6242bf8a341ad04da6` (signed/verified).
- Production Vercel deployment: `dpl_FB5pagH7mBGbCH9WkY6DXj4C7RCa`, READY, exact same main SHA; project `prj_f86feo3wOFg6YrqEsyZLExs0reXq`; domains include `ghoulhouse.app` and `www.ghoulhouse.app`.
- PR #21–#25 remain OPEN and DRAFT. Dependency chain remains #21 → #22 → #23 → #24 → #25, but it is not a current-main release chain: #21 is based on `release/production-implementation-v1` at `0e30cb4b92f9c69b015c9e86e6ef448aafbc7a1d`, while current main is `89c0e4f11e3bb331250d7e6242bf8a341ad04da6`. PR #25 head is `fa43000c6fa666d498499090ffbf1543a90eb90d`; do not rely on older reported head `a713cfb`.
- PR #24 Preview `dpl_EnCT3BMPaQxo9X8nFHApvhUQ83qE` is READY and belongs to the same Vercel project, with exact source SHA `41cfb1dfe46bb6a5fce52f8b0e1e528760d61b74`. It is not current main and does not establish an authenticated employee E2E session.
- The current open-PR inventory contains 40 open PRs, including later CRM, UI, security and research work. The five-PR release chain must not be treated as the complete current integration backlog.

### Current Supabase read-only metadata

- Target `twrpjexrsicaifnleewa` (`ghoulhouse-os-v1-eu`) is `ACTIVE_HEALTHY`, PostgreSQL 17.12.
- Live catalog query: 55 public tables; RLS enabled on all 55.
- Policy metadata: 176 public policies across 52 tables, including 42 restrictive policies. Three RLS-enabled tables have no policies and therefore remain inaccessible under normal RLS evaluation: `customer_portal_sync_runs`, `growth_pilot_payments`, and `growth_pilot_stripe_events`. This is a metadata observation, not proof of every role's effective access.
- Current live migration ledger contains 33 entries. The repository's `supabase/migration-manifest.json` lists 16 SQL files; only five migration version IDs match exactly. Several similarly named migrations have different ledger/file version IDs, and live ledger entries are not represented by current migration files. This is a material source/ledger reconciliation blocker.
- Current CRM counts exceed the 26.12 baseline (for example `crm_companies` 305 and `crm_intake_records` 5,241). Preserve all live records; the historical 49/166 counts are not current counts.
- No production SQL writes, migrations, ledger repairs, test fixtures or business-data changes were performed.

### Gate decision and required next action

**NO-GO remains.** Do not merge PR #21–#25, do not apply migrations, and do not deploy a release candidate from the stale chain. First reconcile the release candidate against current `main` and the complete live migration ledger using reviewed source evidence. Do not infer missing SQL or recreate migration versions from names. Keep the three no-policy tables fail-closed until their intended access contract is explicitly reviewed.

Google Drive access was not available among the connected tools in this run; material-library file permissions, versions and Drive/Canva links were not verified. A live authenticated user session was not exercised. Production deployment remains subject to Jami's separate approval.


## Run update — 2026-12-29 12:13 Europe/Helsinki

### GitHub / release consolidation

- Current `main`: `89c0e4f11e3bb331250d7e6242bf8a341ad04da6`. PR #67 is merged; it added the assigned research workspace. The current production deployment below is built from this exact main SHA.
- PR #23 remains open/draft (head `b4745611d344ebbac99acc396f32a2e3ae157ac8`, base `feat/commercial-persistence-v1`). PR #24 remains open/draft (head `41cfb1dfe46bb6a5fce52f8b0e1e528760d61b74`, base `fix/auth-password-reauthentication-v1`). Both base branches still exist.
- Direct GitHub compare against current main reports PR #23 head **0 commits ahead / 92 behind** and PR #24 head **0 ahead / 90 behind**. Their heads are already ancestors of current main. They are superseded historical PRs, not a merge sequence to execute. Do not merge them or use their old previews as release candidates.
- This release-evidence branch is exactly **one documentation commit ahead of current main and zero behind**. Compare reports only `docs/release/GH_OS_PRODUCTION_FINALIZATION_V1.md` changed. No application source or migration changed.

### Vercel evidence

- Project `ghoulhouse-os-v1` is linked to `Jambovisuaalit/ghoulhouse-os-v1`, project ID `prj_f86feo3wOFg6YrqEsyZLExs0reXq`. Project aliases include `ghoulhouse.app` and `www.ghoulhouse.app`.
- Production is READY on exact main SHA `89c0e4f11e3bb331250d7e6242bf8a341ad04da6`: deployment `dpl_FB5pagH7mBGbCH9WkY6DXj4C7RCa`.
- This evidence branch Preview is READY on exact SHA `4d5ab1f240e0c345bd230a07c19695d6acbb5da9`: deployment `dpl_BMZqkKmaFJ7o75yGJUNcjg75oyjL`. GitHub combined status for both SHAs reports Vercel success only; that is not a substitute for application test suites or signed-in E2E.
- PR #24's old Preview remains READY on exact `41cfb1d`, but it is a historical SHA and not the current release candidate. No login or form submission was performed.

### Database and connected-source limitations

- The previous read-only Supabase audit found **34** live migration ledger rows, while this document's earlier snapshot said 33. This run could not refresh Supabase metadata: the Supabase skill required by the connector is absent from the currently available skill list. No Supabase operation, SQL, migration, ledger repair, or production write was attempted. Treat 34 as the last observed value, not a new verification.
- Google Drive connector tools were not exposed in this run. Material-library permissions, versions, and Drive/Canva links remain unverified.
- The prior migration-to-source mismatch remains open. Do not infer missing SQL, edit the ledger, replay migrations, or treat a matching table count as equivalence.

### Gate decision

**NO-GO remains.** The old #23/#24 merge chain is obsolete because both heads are already contained in current main. The release-evidence branch is documentation-only and does not authorize deployment. Continue with the first unresolved technical gate: refresh read-only Supabase ledger/schema evidence, reconcile every live migration to exact source/hash/history, then validate Auth and role-scoped CRM/commercial behavior using an authorized test identity without production data mutation. No production deployment, merge, database write, migration, customer contact, or public file sharing was performed by this run.


## Verification refresh — 2026-12-29 13:15 EET

This is a read-only release-gate refresh plus documentation evidence. No application source, migration, production setting, or production data was changed.

### Current GitHub state
- Canonical `main` remains `89c0e4f11e3bb331250d7e6242bf8a341ad04da6`; PR #67 is merged at that main commit.
- PR #23 is still OPEN/DRAFT, head `b4745611d344ebbac99acc396f32a2e3ae157ac8`, base `feat/commercial-persistence-v1`.
- PR #24 is still OPEN/DRAFT, head `41cfb1dfe46bb6a5fce52f8b0e1e528760d61b74`, base `fix/auth-password-reauthentication-v1`.
- Neither PR was merged or changed. Their existing dependency bases are not a current-main integration instruction.
- Evidence branch `release/gh-os-final-gate-evidence-20261229` is 2 commits ahead and 0 behind main. The compare reports only this release document changed (+58 lines in the comparison result). Keep it isolated for review.

### Exact Preview verification
- Vercel project `ghoulhouse-os-v1`, project ID `prj_f86feo3wOFg6YrqEsyZLExs0reXq`, is the linked project for the canonical repository.
- The evidence branch commit `29e5682ffb474773529e334dbcd4347f3f154b79` now has a READY Preview: deployment `dpl_ttWGoNDrshxV8ejdCwkJoGcfu6bk`, URL https://ghoulhouse-os-v1-ci606hld3-ghoulhouse.vercel.app.
- GitHub combined commit status for that exact SHA reports one successful Vercel status. No separate GitHub Actions application test result was returned by this status lookup. READY is build/deployment evidence only, not authenticated E2E or application acceptance.
- Production remains READY on main SHA `89c0e4f11e3bb331250d7e6242bf8a341ad04da6`, deployment `dpl_FB5pagH7mBGbCH9WkY6DXj4C7RCa`. No production promotion or alias change occurred.

### Remaining first technical blocker
- Supabase skill discovery returned no available skills in this run; therefore no Supabase connector operation was attempted. Last independently observed migration count remains 34, not freshly verified in this run. The previously observed source/ledger mismatches remain unresolved.
- No Google Drive connector tools were exposed. Material-library ACLs, version history, and Drive/Canva links were not checked.
- The next gate remains read-only canonical Supabase ledger/schema/source reconciliation, followed by authorized Auth/CRM/commercial acceptance. Do not replay migrations, edit the ledger, or use production fixtures.

### Gate
**NO-GO.** Preview readiness for the documentation-only commit does not complete release consolidation or authorize a production release. No main merge, production deployment, database write, migration, user login, customer contact, or public file sharing was performed.
