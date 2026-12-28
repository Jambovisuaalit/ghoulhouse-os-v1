# Käyttöliittymän reittiauditointi ja navigaation rajaus

## Rajaus ja päätös

Auditoitu julkaisuhaara release/crm-evidence-consolidation-v1, lähtö b39dcea. Tässä raportissa navigaatiosta piilottaminen EI tarkoita URL:n poistamista tai käyttöoikeuden myöntämistä. Kaikki sivut, taustakäsittelijät, tietokantataulut, migraatiot ja RLS/RBAC-säännöt säilyvät. Pelkkää rekisterimerkintää ei tulkita valmiiksi toiminnoksi. Paikallistestien ja live-varmennuksen ero raportoidaan PR:ssä. Tuotantoa ei muuteta.

Inventaario: **37 page.tsx-tiedostoa**, **149 laajennettua sivureittiä**, joista **100 piilotettua** (mukana aiemmassa muutoksessa jo päävalikosta piilotetut), yksi eristetty design-esikatselu ja asiakasportaalin 404-reitit. Dynaaminen jäsenen ID tarkoittaa reittimallia, ei henkilötiedon inventointia. Sivutiedostojen ja tämän inventaarion täydellinen vastaavuus testataan.

## Nyt täydennetty navigaatiosiivoaminen

- Demo-perheiden alivalikot eivät enää linkitä muihin demoihin edes suoraan vanhaan URL:ään saapuneelle käyttäjälle. Turvallinen paluulinkki työpöydälle säilyy. Finance/reports-ajanjaksolinkit poistettu, koska toimivaa raporttilähdettä ei ole. Alkuperäiset suoran URL:n tilanluku- ja valtuutuspolut säilyvät.
- Keskeneräiset organisaatiohallinnan invites/pending-linkit piilotettu. Todelliset jäsenet, organisaatiotiedot, rooliluku, oikeusmatriisi ja auditointi säilyvät oikeuksien mukaan.
- approvals on sama tallennettujen tarjousversioiden listaus kuin offers. Päällekkäinen valikkolinkki piilotettu, mutta hyväksyntä- ja sopimuslomakkeet säilyvät tarjouksessa.
- Myynnin alivalikon rinnakkaiset queue/pipeline/overview/followups ja keskeneräiset contact/discovery/calendar/targets/lost ohjauslinkit korvattu todellisilla työpöytä-, CRM-jono-, kanban- ja tehtävälinkeillä. Alkuperäiset sivut/logiikka eivät muutu reititystasolla.
- CRM:n tutkimusjono tarkoittaa tuotuja lähderivejä, revenue tietuekohtaista varmennusprosessia ja operations prospektin työvaiheita: eivät ole sama toiminto, eikä niitä poisteta saman aihealueen perusteella. CSV-yritystuonti ja kontaktituonti ovat eri tietolajeja ja säilyvät.
- /foundation on erillinen dataton suunnitteluesikatselu, johon operatiivinen työtila ei linkitä. Sen dokumentaation sisäiset ankkurit säilyvät; niitä ei lasketa ERP-sivuiksi tai työtilan moduuleiksi.

## Kaikki piilotetut sivut

| Reitti | Syy | Kanoninen toiminto |
|---|---|---|
| `/auth/activate` | Next.js-yhteensopivuusohjaus, ei rinnakkainen valikkotoiminto. | `/auth/invite` |
| `/auth/login` | Next.js-yhteensopivuusohjaus, ei rinnakkainen valikkotoiminto. | `/login` |
| `/workspace/academy/overview` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/academy/trainer` | Kouluttajan toiminto ei ole käytössä: sivu ohjaa aina /403-näkymään myös täydellä roolifixtuurilla. | `/workspace` |
| `/workspace/accounts/customers` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/accounts/feedback` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/accounts/onboarding` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/accounts/overview` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/accounts/renewals` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/accounts/risks` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/admin/automations` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/admin/features` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/admin/health` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/admin/integrations` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/admin/jobs` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/admin/logs` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/admin/releases` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/admin/security` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/assets/archive` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/assets/brand` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/assets/folders` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/assets/grid` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/assets/list` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/assets/permissions` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/assets/preview` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/assets/upload` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/assets/versions` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/commercial/approvals` | Sama tarjouslistaus ja sisäinen hyväksyntä kuin tarjousrekisterissä. Hyväksyntälomakkeet säilyvät siellä. | `/workspace/commercial/offers` |
| `/workspace/commercial/compare` | Sama tallennettu katalogi/tarjous/sopimus tai keskeneräinen irrallinen esikatselu; PDF:t ja versiot säilyvät tietueen toiminnoissa. | `/workspace/commercial/offers` |
| `/workspace/commercial/contract` | Sama tallennettu katalogi/tarjous/sopimus tai keskeneräinen irrallinen esikatselu; PDF:t ja versiot säilyvät tietueen toiminnoissa. | `/workspace/commercial/contracts` |
| `/workspace/commercial/preview` | Sama tallennettu katalogi/tarjous/sopimus tai keskeneräinen irrallinen esikatselu; PDF:t ja versiot säilyvät tietueen toiminnoissa. | `/workspace/commercial/offers` |
| `/workspace/commercial/prices` | Sama tallennettu katalogi/tarjous/sopimus tai keskeneräinen irrallinen esikatselu; PDF:t ja versiot säilyvät tietueen toiminnoissa. | `/workspace/commercial/catalog` |
| `/workspace/commercial/product` | Sama tallennettu katalogi/tarjous/sopimus tai keskeneräinen irrallinen esikatselu; PDF:t ja versiot säilyvät tietueen toiminnoissa. | `/workspace/commercial/catalog` |
| `/workspace/commercial/services` | Sama tallennettu katalogi/tarjous/sopimus tai keskeneräinen irrallinen esikatselu; PDF:t ja versiot säilyvät tietueen toiminnoissa. | `/workspace/commercial/catalog` |
| `/workspace/commercial/templates` | Sama tallennettu katalogi/tarjous/sopimus tai keskeneräinen irrallinen esikatselu; PDF:t ja versiot säilyvät tietueen toiminnoissa. | `/workspace/commercial/catalog` |
| `/workspace/dashboard/accounts` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/dashboard/finance` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/dashboard/hr` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/dashboard/management` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/dashboard/production` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/dashboard/sales` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/dashboard/technical` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/finance/budget` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/finance/commissions` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/finance/expenses` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/finance/invoice` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/finance/invoices` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/finance/netvisor` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/finance/overdue` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/finance/overview` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/finance/payments` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/finance/profitability` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/finance/receivables` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/hr/contracts` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/hr/documents` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/hr/employee` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/hr/employees` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/hr/goals` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/hr/onboarding` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/hr/overview` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/hr/shifts` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/hr/time` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/organization/invites` | Kutsujen lähetys/jäsenyyksien aktivointitoiminto ei ole käytössä; piilotettu jäsenhallinnan alivalikosta. | Ei vielä toimivaa vastinetta |
| `/workspace/organization/pending` | Kutsujen lähetys/jäsenyyksien aktivointitoiminto ei ole käytössä; piilotettu jäsenhallinnan alivalikosta. | Ei vielä toimivaa vastinetta |
| `/workspace/production/approvals` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/production/calendar` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/production/capacity` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/production/history` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/production/overview` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/production/publishing` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/production/quality` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/production/queue` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/production/workcard` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/projects/create` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/projects/deliveries` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/projects/history` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/projects/kanban` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/projects/list` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/projects/materials` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/projects/milestones` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/projects/overview` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/projects/tasks` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/projects/timeline` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/reports/accounts` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/reports/ceo` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/reports/exports` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/reports/finance` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/reports/kpi` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/reports/production` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/reports/prospecting` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/reports/sales` | Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista. | `/workspace` |
| `/workspace/sales/calendar` | Keskeneräinen erillinen myyntinäkymä; varsinainen kirjaus säilyy yrityksen myyntiprosessissa. | Ei vielä toimivaa vastinetta |
| `/workspace/sales/contact` | Keskeneräinen erillinen myyntinäkymä; varsinainen kirjaus säilyy yrityksen myyntiprosessissa. | Ei vielä toimivaa vastinetta |
| `/workspace/sales/discovery` | Keskeneräinen erillinen myyntinäkymä; varsinainen kirjaus säilyy yrityksen myyntiprosessissa. | Ei vielä toimivaa vastinetta |
| `/workspace/sales/followups` | Rinnakkainen sisäänkäynti tai paikkamerkki; käytä toimivaa kanonista työnkulkua. | `/workspace/tasks` |
| `/workspace/sales/lost` | Keskeneräinen erillinen myyntinäkymä; varsinainen kirjaus säilyy yrityksen myyntiprosessissa. | Ei vielä toimivaa vastinetta |
| `/workspace/sales/overview` | Rinnakkainen sisäänkäynti tai paikkamerkki; käytä toimivaa kanonista työnkulkua. | `/workspace` |
| `/workspace/sales/pipeline` | Rinnakkainen sisäänkäynti tai paikkamerkki; käytä toimivaa kanonista työnkulkua. | `/workspace/sales/kanban` |
| `/workspace/sales/queue` | Rinnakkainen sisäänkäynti tai paikkamerkki; käytä toimivaa kanonista työnkulkua. | `/workspace/crm/queue` |
| `/workspace/sales/targets` | Keskeneräinen erillinen myyntinäkymä; varsinainen kirjaus säilyy yrityksen myyntiprosessissa. | Ei vielä toimivaa vastinetta |

## Täydellinen sivureittiluettelo

| Reitti | Toteutustaso/navigaatio | Sivutiedosto |
|---|---|---|
| `/auth/activate` | Piilotettu: päällekkäinen | `src/app/auth/activate/page.tsx` |
| `/auth/change-password` | Kontekstuaalinen | `src/app/auth/change-password/page.tsx` |
| `/auth/forgot-password` | Kontekstuaalinen | `src/app/auth/forgot-password/page.tsx` |
| `/auth/invite` | Kontekstuaalinen | `src/app/auth/invite/page.tsx` |
| `/auth/login` | Piilotettu: päällekkäinen | `src/app/auth/login/page.tsx` |
| `/auth/pending` | Kontekstuaalinen | `src/app/auth/pending/page.tsx` |
| `/auth/reset-password` | Kontekstuaalinen | `src/app/auth/reset-password/page.tsx` |
| `/auth/select-organization` | Kontekstuaalinen | `src/app/auth/select-organization/page.tsx` |
| `/foundation` | Eristetty demo | `src/app/foundation/page.tsx` |
| `/login` | Kontekstuaalinen | `src/app/login/page.tsx` |
| `/portal` | Estetty 404 | `src/app/portal/page.tsx` |
| `/portal/approvals` | Estetty 404 | `src/app/portal/[section]/page.tsx` |
| `/portal/calendar` | Estetty 404 | `src/app/portal/[section]/page.tsx` |
| `/portal/content` | Estetty 404 | `src/app/portal/[section]/page.tsx` |
| `/portal/contracts` | Estetty 404 | `src/app/portal/[section]/page.tsx` |
| `/portal/profile` | Estetty 404 | `src/app/portal/[section]/page.tsx` |
| `/portal/projects` | Estetty 404 | `src/app/portal/[section]/page.tsx` |
| `/portal/reports` | Estetty 404 | `src/app/portal/[section]/page.tsx` |
| `/portal/services` | Estetty 404 | `src/app/portal/[section]/page.tsx` |
| `/portal/support` | Estetty 404 | `src/app/portal/[section]/page.tsx` |
| `/portal/upload` | Estetty 404 | `src/app/portal/[section]/page.tsx` |
| `/workspace` | Näkyvä, oikeusrajattu | `src/app/workspace/page.tsx` |
| `/workspace/academy/overview` | Piilotettu: keskeneräinen | `src/app/workspace/academy/[section]/page.tsx` |
| `/workspace/academy/trainer` | Piilotettu: keskeneräinen | `src/app/workspace/academy/[section]/page.tsx` |
| `/workspace/accounts/customers` | Piilotettu: keskeneräinen | `src/app/workspace/accounts/[section]/page.tsx` |
| `/workspace/accounts/feedback` | Piilotettu: keskeneräinen | `src/app/workspace/accounts/[section]/page.tsx` |
| `/workspace/accounts/onboarding` | Piilotettu: keskeneräinen | `src/app/workspace/accounts/[section]/page.tsx` |
| `/workspace/accounts/overview` | Piilotettu: keskeneräinen | `src/app/workspace/accounts/[section]/page.tsx` |
| `/workspace/accounts/renewals` | Piilotettu: keskeneräinen | `src/app/workspace/accounts/[section]/page.tsx` |
| `/workspace/accounts/risks` | Piilotettu: keskeneräinen | `src/app/workspace/accounts/[section]/page.tsx` |
| `/workspace/admin/automations` | Piilotettu: keskeneräinen | `src/app/workspace/admin/[section]/page.tsx` |
| `/workspace/admin/features` | Piilotettu: keskeneräinen | `src/app/workspace/admin/[section]/page.tsx` |
| `/workspace/admin/health` | Piilotettu: keskeneräinen | `src/app/workspace/admin/[section]/page.tsx` |
| `/workspace/admin/integrations` | Piilotettu: keskeneräinen | `src/app/workspace/admin/[section]/page.tsx` |
| `/workspace/admin/jobs` | Piilotettu: keskeneräinen | `src/app/workspace/admin/[section]/page.tsx` |
| `/workspace/admin/logs` | Piilotettu: keskeneräinen | `src/app/workspace/admin/[section]/page.tsx` |
| `/workspace/admin/releases` | Piilotettu: keskeneräinen | `src/app/workspace/admin/[section]/page.tsx` |
| `/workspace/admin/security` | Piilotettu: keskeneräinen | `src/app/workspace/admin/[section]/page.tsx` |
| `/workspace/assets/archive` | Piilotettu: keskeneräinen | `src/app/workspace/assets/[section]/page.tsx` |
| `/workspace/assets/brand` | Piilotettu: keskeneräinen | `src/app/workspace/assets/[section]/page.tsx` |
| `/workspace/assets/folders` | Piilotettu: keskeneräinen | `src/app/workspace/assets/[section]/page.tsx` |
| `/workspace/assets/grid` | Piilotettu: keskeneräinen | `src/app/workspace/assets/[section]/page.tsx` |
| `/workspace/assets/list` | Piilotettu: keskeneräinen | `src/app/workspace/assets/[section]/page.tsx` |
| `/workspace/assets/permissions` | Piilotettu: keskeneräinen | `src/app/workspace/assets/[section]/page.tsx` |
| `/workspace/assets/preview` | Piilotettu: keskeneräinen | `src/app/workspace/assets/[section]/page.tsx` |
| `/workspace/assets/upload` | Piilotettu: keskeneräinen | `src/app/workspace/assets/[section]/page.tsx` |
| `/workspace/assets/versions` | Piilotettu: keskeneräinen | `src/app/workspace/assets/[section]/page.tsx` |
| `/workspace/commercial/approvals` | Piilotettu: päällekkäinen | `src/app/workspace/commercial/[section]/page.tsx` |
| `/workspace/commercial/catalog` | Näkyvä, oikeusrajattu | `src/app/workspace/commercial/[section]/page.tsx` |
| `/workspace/commercial/compare` | Piilotettu: päällekkäinen | `src/app/workspace/commercial/[section]/page.tsx` |
| `/workspace/commercial/contract` | Piilotettu: päällekkäinen | `src/app/workspace/commercial/[section]/page.tsx` |
| `/workspace/commercial/contracts` | Näkyvä, oikeusrajattu | `src/app/workspace/commercial/[section]/page.tsx` |
| `/workspace/commercial/evidence` | Näkyvä, oikeusrajattu | `src/app/workspace/commercial/evidence/page.tsx` |
| `/workspace/commercial/generator` | Kontekstuaalinen | `src/app/workspace/commercial/[section]/page.tsx` |
| `/workspace/commercial/offers` | Näkyvä, oikeusrajattu | `src/app/workspace/commercial/[section]/page.tsx` |
| `/workspace/commercial/preview` | Piilotettu: päällekkäinen | `src/app/workspace/commercial/[section]/page.tsx` |
| `/workspace/commercial/prices` | Piilotettu: päällekkäinen | `src/app/workspace/commercial/[section]/page.tsx` |
| `/workspace/commercial/product` | Piilotettu: päällekkäinen | `src/app/workspace/commercial/[section]/page.tsx` |
| `/workspace/commercial/services` | Piilotettu: päällekkäinen | `src/app/workspace/commercial/[section]/page.tsx` |
| `/workspace/commercial/templates` | Piilotettu: päällekkäinen | `src/app/workspace/commercial/[section]/page.tsx` |
| `/workspace/crm/companies` | Näkyvä, oikeusrajattu | `src/app/workspace/crm/[section]/page.tsx` |
| `/workspace/crm/contact-import` | Kontekstuaalinen | `src/app/workspace/crm/contact-import/page.tsx` |
| `/workspace/crm/contacts` | Näkyvä, oikeusrajattu | `src/app/workspace/crm/[section]/page.tsx` |
| `/workspace/crm/create` | Kontekstuaalinen | `src/app/workspace/crm/[section]/page.tsx` |
| `/workspace/crm/duplicates` | Kontekstuaalinen | `src/app/workspace/crm/[section]/page.tsx` |
| `/workspace/crm/import` | Kontekstuaalinen | `src/app/workspace/crm/[section]/page.tsx` |
| `/workspace/crm/operations` | Kontekstuaalinen | `src/app/workspace/crm/operations/page.tsx` |
| `/workspace/crm/overview` | Kontekstuaalinen | `src/app/workspace/crm/[section]/page.tsx` |
| `/workspace/crm/queue` | Näkyvä, oikeusrajattu | `src/app/workspace/crm/[section]/page.tsx` |
| `/workspace/crm/research` | Kontekstuaalinen | `src/app/workspace/crm/[section]/page.tsx` |
| `/workspace/crm/revenue` | Kontekstuaalinen | `src/app/workspace/crm/revenue/page.tsx` |
| `/workspace/crm/sales-record` | Kontekstuaalinen | `src/app/workspace/crm/sales-record/page.tsx` |
| `/workspace/crm/suppression` | Kontekstuaalinen | `src/app/workspace/crm/[section]/page.tsx` |
| `/workspace/dashboard/accounts` | Piilotettu: keskeneräinen | `src/app/workspace/dashboard/[id]/page.tsx` |
| `/workspace/dashboard/finance` | Piilotettu: keskeneräinen | `src/app/workspace/dashboard/[id]/page.tsx` |
| `/workspace/dashboard/hr` | Piilotettu: keskeneräinen | `src/app/workspace/dashboard/[id]/page.tsx` |
| `/workspace/dashboard/management` | Piilotettu: keskeneräinen | `src/app/workspace/dashboard/[id]/page.tsx` |
| `/workspace/dashboard/production` | Piilotettu: keskeneräinen | `src/app/workspace/dashboard/[id]/page.tsx` |
| `/workspace/dashboard/sales` | Piilotettu: keskeneräinen | `src/app/workspace/dashboard/[id]/page.tsx` |
| `/workspace/dashboard/technical` | Piilotettu: keskeneräinen | `src/app/workspace/dashboard/[id]/page.tsx` |
| `/workspace/finance/budget` | Piilotettu: keskeneräinen | `src/app/workspace/finance/[section]/page.tsx` |
| `/workspace/finance/commissions` | Piilotettu: keskeneräinen | `src/app/workspace/finance/[section]/page.tsx` |
| `/workspace/finance/expenses` | Piilotettu: keskeneräinen | `src/app/workspace/finance/[section]/page.tsx` |
| `/workspace/finance/invoice` | Piilotettu: keskeneräinen | `src/app/workspace/finance/[section]/page.tsx` |
| `/workspace/finance/invoices` | Piilotettu: keskeneräinen | `src/app/workspace/finance/[section]/page.tsx` |
| `/workspace/finance/netvisor` | Piilotettu: keskeneräinen | `src/app/workspace/finance/[section]/page.tsx` |
| `/workspace/finance/overdue` | Piilotettu: keskeneräinen | `src/app/workspace/finance/[section]/page.tsx` |
| `/workspace/finance/overview` | Piilotettu: keskeneräinen | `src/app/workspace/finance/[section]/page.tsx` |
| `/workspace/finance/payments` | Piilotettu: keskeneräinen | `src/app/workspace/finance/[section]/page.tsx` |
| `/workspace/finance/profitability` | Piilotettu: keskeneräinen | `src/app/workspace/finance/[section]/page.tsx` |
| `/workspace/finance/receivables` | Piilotettu: keskeneräinen | `src/app/workspace/finance/[section]/page.tsx` |
| `/workspace/hr/contracts` | Piilotettu: keskeneräinen | `src/app/workspace/hr/[section]/page.tsx` |
| `/workspace/hr/documents` | Piilotettu: keskeneräinen | `src/app/workspace/hr/[section]/page.tsx` |
| `/workspace/hr/employee` | Piilotettu: keskeneräinen | `src/app/workspace/hr/[section]/page.tsx` |
| `/workspace/hr/employees` | Piilotettu: keskeneräinen | `src/app/workspace/hr/[section]/page.tsx` |
| `/workspace/hr/goals` | Piilotettu: keskeneräinen | `src/app/workspace/hr/[section]/page.tsx` |
| `/workspace/hr/onboarding` | Piilotettu: keskeneräinen | `src/app/workspace/hr/[section]/page.tsx` |
| `/workspace/hr/overview` | Piilotettu: keskeneräinen | `src/app/workspace/hr/[section]/page.tsx` |
| `/workspace/hr/shifts` | Piilotettu: keskeneräinen | `src/app/workspace/hr/[section]/page.tsx` |
| `/workspace/hr/time` | Piilotettu: keskeneräinen | `src/app/workspace/hr/[section]/page.tsx` |
| `/workspace/organization/audit` | Kontekstuaalinen | `src/app/workspace/organization/[section]/page.tsx` |
| `/workspace/organization/invites` | Piilotettu: keskeneräinen | `src/app/workspace/organization/[section]/page.tsx` |
| `/workspace/organization/member/[id]` | Kontekstuaalinen | `src/app/workspace/organization/member/[id]/page.tsx` |
| `/workspace/organization/members` | Näkyvä, oikeusrajattu | `src/app/workspace/organization/[section]/page.tsx` |
| `/workspace/organization/overview` | Kontekstuaalinen | `src/app/workspace/organization/[section]/page.tsx` |
| `/workspace/organization/pending` | Piilotettu: keskeneräinen | `src/app/workspace/organization/[section]/page.tsx` |
| `/workspace/organization/permissions` | Kontekstuaalinen | `src/app/workspace/organization/[section]/page.tsx` |
| `/workspace/organization/roles` | Kontekstuaalinen | `src/app/workspace/organization/[section]/page.tsx` |
| `/workspace/production/approvals` | Piilotettu: keskeneräinen | `src/app/workspace/production/[section]/page.tsx` |
| `/workspace/production/calendar` | Piilotettu: keskeneräinen | `src/app/workspace/production/[section]/page.tsx` |
| `/workspace/production/capacity` | Piilotettu: keskeneräinen | `src/app/workspace/production/[section]/page.tsx` |
| `/workspace/production/history` | Piilotettu: keskeneräinen | `src/app/workspace/production/[section]/page.tsx` |
| `/workspace/production/overview` | Piilotettu: keskeneräinen | `src/app/workspace/production/[section]/page.tsx` |
| `/workspace/production/publishing` | Piilotettu: keskeneräinen | `src/app/workspace/production/[section]/page.tsx` |
| `/workspace/production/quality` | Piilotettu: keskeneräinen | `src/app/workspace/production/[section]/page.tsx` |
| `/workspace/production/queue` | Piilotettu: keskeneräinen | `src/app/workspace/production/[section]/page.tsx` |
| `/workspace/production/workcard` | Piilotettu: keskeneräinen | `src/app/workspace/production/[section]/page.tsx` |
| `/workspace/profile` | Kontekstuaalinen | `src/app/workspace/profile/page.tsx` |
| `/workspace/projects/create` | Piilotettu: keskeneräinen | `src/app/workspace/projects/[section]/page.tsx` |
| `/workspace/projects/deliveries` | Piilotettu: keskeneräinen | `src/app/workspace/projects/[section]/page.tsx` |
| `/workspace/projects/history` | Piilotettu: keskeneräinen | `src/app/workspace/projects/[section]/page.tsx` |
| `/workspace/projects/kanban` | Piilotettu: keskeneräinen | `src/app/workspace/projects/[section]/page.tsx` |
| `/workspace/projects/list` | Piilotettu: keskeneräinen | `src/app/workspace/projects/[section]/page.tsx` |
| `/workspace/projects/materials` | Piilotettu: keskeneräinen | `src/app/workspace/projects/[section]/page.tsx` |
| `/workspace/projects/milestones` | Piilotettu: keskeneräinen | `src/app/workspace/projects/[section]/page.tsx` |
| `/workspace/projects/overview` | Piilotettu: keskeneräinen | `src/app/workspace/projects/[section]/page.tsx` |
| `/workspace/projects/tasks` | Piilotettu: keskeneräinen | `src/app/workspace/projects/[section]/page.tsx` |
| `/workspace/projects/timeline` | Piilotettu: keskeneräinen | `src/app/workspace/projects/[section]/page.tsx` |
| `/workspace/reports/accounts` | Piilotettu: keskeneräinen | `src/app/workspace/reports/[section]/page.tsx` |
| `/workspace/reports/ceo` | Piilotettu: keskeneräinen | `src/app/workspace/reports/[section]/page.tsx` |
| `/workspace/reports/exports` | Piilotettu: keskeneräinen | `src/app/workspace/reports/[section]/page.tsx` |
| `/workspace/reports/finance` | Piilotettu: keskeneräinen | `src/app/workspace/reports/[section]/page.tsx` |
| `/workspace/reports/kpi` | Piilotettu: keskeneräinen | `src/app/workspace/reports/[section]/page.tsx` |
| `/workspace/reports/production` | Piilotettu: keskeneräinen | `src/app/workspace/reports/[section]/page.tsx` |
| `/workspace/reports/prospecting` | Piilotettu: keskeneräinen | `src/app/workspace/reports/[section]/page.tsx` |
| `/workspace/reports/sales` | Piilotettu: keskeneräinen | `src/app/workspace/reports/[section]/page.tsx` |
| `/workspace/sales/calendar` | Piilotettu: keskeneräinen | `src/app/workspace/sales/[section]/page.tsx` |
| `/workspace/sales/contact` | Piilotettu: keskeneräinen | `src/app/workspace/sales/[section]/page.tsx` |
| `/workspace/sales/discovery` | Piilotettu: keskeneräinen | `src/app/workspace/sales/[section]/page.tsx` |
| `/workspace/sales/followups` | Piilotettu: päällekkäinen | `src/app/workspace/sales/[section]/page.tsx` |
| `/workspace/sales/kanban` | Näkyvä, oikeusrajattu | `src/app/workspace/sales/[section]/page.tsx` |
| `/workspace/sales/lost` | Piilotettu: keskeneräinen | `src/app/workspace/sales/[section]/page.tsx` |
| `/workspace/sales/overview` | Piilotettu: päällekkäinen | `src/app/workspace/sales/[section]/page.tsx` |
| `/workspace/sales/pipeline` | Piilotettu: päällekkäinen | `src/app/workspace/sales/[section]/page.tsx` |
| `/workspace/sales/queue` | Piilotettu: päällekkäinen | `src/app/workspace/sales/[section]/page.tsx` |
| `/workspace/sales/targets` | Piilotettu: keskeneräinen | `src/app/workspace/sales/[section]/page.tsx` |
| `/workspace/search` | Näkyvä, oikeusrajattu | `src/app/workspace/search/page.tsx` |
| `/workspace/settings` | Näkyvä, oikeusrajattu | `src/app/workspace/settings/page.tsx` |
| `/workspace/tasks` | Näkyvä, oikeusrajattu | `src/app/workspace/tasks/page.tsx` |

## Muut URL:t, eivät uusia sivuja

Next.js-ohjaukset: / → /workspace; /auth/login → /login; /auth/activate → /auth/invite?activate=true; /dashboard/:path*, /chat/:path*, /mail/:path* → /foundation. Redirect- ja proxy-logiikkaa EI muuteta tässä työssä. /403 ja /404 muodostetaan nykyisessä proxyssa oikeilla tilakoodeilla. /portal/* on edelleen 404. Julkista rekisteröitymistä ei ole. route.ts-käsittelijät (auth, tallennus, organisaationvaihto, PDF) ovat toimintoja eivätkä poistettavia valikkosivuja; ne säilyvät alkuperäisinä.

## Varmentamisen rajat

Toiminnallisuus tarkoittaa toteutettua lähdekoodi-/tietokantapolkua, ei lupausta siitä että kaikki live-ympäristön taulut, käyttäjät tai ehdot on hyväksytty. Piilotus ei tee keskeneräistä näkymää valmiiksi. Suoran URL:n oikeustestit säilytetään. Kirjautunut Preview vaatii todellisen sovellusistunnon; fixtuuria ei julkaista kirjautumisohitukseksi. Lopulliset testitulokset ja commit raportoidaan PR #29:ssä.
