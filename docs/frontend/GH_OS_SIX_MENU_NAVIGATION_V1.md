# GH_OS_SIX_MENU_NAVIGATION_V1

## Scope and baseline

Application: `ghoulhouse.app`, repository `Jambovisuaalit/ghoulhouse-os-v1`, observed live commit `a6e621708dd7b9f63291dd70ed0d06acaa8eec37`. Built on the verified navigation-audit tree of PR #31, commit `2d039d9d0712bd4f61b09ef42add89ea5466959e`. Production is not updated merely by creating this release candidate.

Exactly six ordered menu definitions replace the previous flat sidebar groups. A fully authorized user gets 25 operational destinations nested beneath six parent controls. The desktop sidebar, mobile dialog and command palette derive links from the same server-filtered registry. Direct URLs and existing contextual links, API routes, route guards, database tables, policies, and RPC implementations remain intact.

| Main menu | Operational child destinations |
| --- | --- |
| Työpöytä | Yleiskatsaus, Haku, Omat tehtävät |
| CRM | CRM-yhteenveto, Yritysrekisteri, Kontaktit, Tutkimusjono, Estolistan tarkistus, Duplikaattien tarkastus, Uusi yritys, CSV-tuonti |
| Myynti | Oma myyntijono, Myyntiputki, Tutkimus ja myyntiprosessi, Tarjoukset, Uusi tarjous |
| Asiakkuudet | Sopimusluonnokset |
| Talous | Tuotteet ja hinnastot |
| Hallinta | Organisaation perustiedot, Jäsenet ja oikeudet, Roolirekisteri, Käyttöoikeusmatriisi, Auditointiloki, Oma profiili, Asetukset |

The 97 legacy/prototype targets excluded by the preceding audit stay out of primary navigation. Dedicated accounts and finance roles receive truthful module readiness text instead of links to incomplete interfaces. Contract drafts and the pricing catalogue are existing commercial views; access to them still requires `sales.read`. No signed contracts, account records, payments or accounting integration are claimed based on those views.

## Role checks

Supabase project `twrpjexrsicaifnleewa` (`ghoulhouse-os-v1-eu`) was observed ACTIVE_HEALTHY. Read-only inspection of role permissions confirmed distinct accounts, finance, management and sales roles; no user or permission records were modified.

The existing organization-scoped server-side `requirePermission` calls still validate the current authenticated user and RPC result before constructing navigation. Read-only sales does not expose create, import or offer generator links: all three require both sales.read and sales.create. Audit log uses audit.read independently of membership read. Member administration routes use organization.members_read. Profile, settings and organization basics require the existing active authenticated workspace.

Menus without an authorized operational route or an authorized readiness message are omitted. No client-side role editing, service-role key, new grant or database write is introduced by this change.

## Interaction

- One disclosure group at a time; the current route's parent is expanded and its child highlighted after navigation.
- Company cards, organization member details and legacy commercial aliases highlight the relevant canonical section without adding duplicate links.
- At viewport widths below 1024 px the existing modal provides the same accessible disclosure buttons and links, supports keyboard use, closes on route selection and restores focus appropriately. Resize to desktop closes the mobile dialog.
- Parent controls and links have at least 44 px hit areas; reduced-motion preference is respected. Deep links and record search remain available.
- Existing unsaved-edit protection continues to apply to navigation.

## Release gate

- Run `npm run test:auth`.
- Run `npm run test:e2e:workspace -- --navigation-http` for the isolated authenticated HTTP/rendering matrix without a browser.
- Run `npm run test:e2e:workspace -- --navigation` for mobile, desktop, keyboard, direct routes, permission revocation and axe checks with Chromium. The dedicated workflow uses an isolated fixture and requires no production credentials.
- Review Vercel Preview. Keep production unchanged until browser QA and outstanding release consolidation are complete.

Local verification: 52/52 auth tests passed; TypeScript check and production build passed; authenticated HTTP matrix passed (all 25 destinations, ten permission combinations). Interactive Chromium QA remains outstanding locally because the browser executable is missing.
