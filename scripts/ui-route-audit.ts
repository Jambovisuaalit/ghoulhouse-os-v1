import { accountSections } from "../src/lib/accounts/registry";
import { assetSections } from "../src/lib/assets/registry";
import { commercialSections, operationalCommercialSections } from "../src/lib/commercial/registry";
import { crmSections } from "../src/lib/crm/registry";
import { dashboards } from "../src/lib/dashboard/registry";
import { financeSections } from "../src/lib/finance/registry";
import { academySections, hrSections } from "../src/lib/hr/registry";
import { portalSections } from "../src/lib/portal/registry";
import { productionSections } from "../src/lib/production/registry";
import { projectSections } from "../src/lib/projects/registry";
import { adminSections, reports } from "../src/lib/reporting/registry";
import { salesSections } from "../src/lib/sales/registry";
import { workspaceRoutes } from "../src/lib/workspace/navigation";
import { readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

export type UiRoute = {
  path: string;
  source: string;
  disposition: "visible" | "contextual" | "hidden_incomplete" | "hidden_duplicate" | "isolated_demo" | "disabled";
  reason: string;
  canonical?: string;
};
const organizationSections = ["overview", "members", "invites", "roles", "permissions", "pending", "audit"];
const staticPages = [
  "/auth/activate",
  "/auth/change-password",
  "/auth/forgot-password",
  "/auth/invite",
  "/auth/login",
  "/auth/pending",
  "/auth/reset-password",
  "/auth/select-organization",
  "/login",
  "/foundation",
  "/portal",
  "/workspace",
  "/workspace/commercial/evidence",
  "/workspace/crm/contact-import",
  "/workspace/crm/operations",
  "/workspace/crm/revenue",
  "/workspace/crm/sales-record",
  "/workspace/profile",
  "/workspace/search",
  "/workspace/settings",
  "/workspace/tasks",
];
const publicAuth = new Set(staticPages.filter((path) => path.startsWith("/auth/") || path === "/login"));
const implementedOrganization = new Set(["overview", "members", "roles", "permissions", "audit"]);
const commercialNav = new Set(operationalCommercialSections.map(([id]) => id as string));
const mainNav = new Set(workspaceRoutes.map((route) => route.href as string));
const demoFamilies = [
  "accounts",
  "projects",
  "production",
  "assets",
  "finance",
  "hr",
  "academy",
  "reports",
  "admin",
  "dashboard",
];
export function disposition(path: string): Pick<UiRoute, "disposition" | "reason" | "canonical"> {
  if (path === "/foundation")
    return {
      disposition: "isolated_demo",
      reason:
        "Dataton design-esikatselu; ei linkkiä operatiivisessa työtilassa. Sen sisäiset ankkurit eivät ole liiketoimintareittejä.",
    };
  if (path === "/portal" || path.startsWith("/portal/"))
    return { disposition: "disabled", reason: "Proxy palauttaa 404; asiakasportaalin taustaluonnoksia ei aktivoida." };
  if (path === "/auth/login" || path === "/auth/activate")
    return {
      disposition: "hidden_duplicate",
      reason: "Next.js-yhteensopivuusohjaus, ei rinnakkainen valikkotoiminto.",
      canonical: path.endsWith("login") ? "/login" : "/auth/invite",
    };
  if (publicAuth.has(path))
    return {
      disposition: "contextual",
      reason: "Todellinen kirjautumis-/salasana-/kutsu-/jäsenyysprosessi; vain asiaankuuluvat ohjaukset ja linkit.",
    };
  if (path === "/workspace/academy/trainer")
    return {
      disposition: "hidden_incomplete",
      reason: "Kouluttajan toiminto ei ole käytössä: sivu ohjaa aina /403-näkymään myös täydellä roolifixtuurilla.",
      canonical: "/workspace",
    };
  if (demoFamilies.some((family) => path.startsWith(`/workspace/${family}/`)))
    return {
      disposition: "hidden_incomplete",
      reason: "Puuttuva operatiivinen tietolähde/työnkulku; poistettu päävalikosta ja keskinäisistä alivalikoista.",
      canonical: "/workspace",
    };
  if (path.startsWith("/workspace/sales/") && path !== "/workspace/sales/kanban") {
    const aliases: Record<string, string> = {
      queue: "/workspace/crm/queue",
      pipeline: "/workspace/sales/kanban",
      overview: "/workspace",
      followups: "/workspace/tasks",
    };
    const canonical = aliases[path.slice(path.lastIndexOf("/") + 1)];
    return {
      disposition: canonical ? "hidden_duplicate" : "hidden_incomplete",
      reason: canonical
        ? "Rinnakkainen sisäänkäynti tai paikkamerkki; käytä toimivaa kanonista työnkulkua."
        : "Keskeneräinen erillinen myyntinäkymä; varsinainen kirjaus säilyy yrityksen myyntiprosessissa.",
      canonical,
    };
  }
  if (path.startsWith("/workspace/commercial/")) {
    const id = path.slice(path.lastIndexOf("/") + 1);
    if (!commercialNav.has(id) && id !== "evidence") {
      let canonical = "/workspace/commercial/offers";
      if (["product", "services", "prices", "templates"].includes(id)) canonical = "/workspace/commercial/catalog";
      if (id === "contract") canonical = "/workspace/commercial/contracts";
      return {
        disposition: "hidden_duplicate",
        reason:
          id === "approvals"
            ? "Sama tarjouslistaus ja sisäinen hyväksyntä kuin tarjousrekisterissä. Hyväksyntälomakkeet säilyvät siellä."
            : "Sama tallennettu katalogi/tarjous/sopimus tai keskeneräinen irrallinen esikatselu; PDF:t ja versiot säilyvät tietueen toiminnoissa.",
        canonical,
      };
    }
  }
  if (path.startsWith("/workspace/organization/") && !path.startsWith("/workspace/organization/member/")) {
    const id = path.slice(path.lastIndexOf("/") + 1);
    if (!implementedOrganization.has(id))
      return {
        disposition: "hidden_incomplete",
        reason:
          "Kutsujen lähetys/jäsenyyksien aktivointitoiminto ei ole käytössä; piilotettu jäsenhallinnan alivalikosta.",
      };
  }
  return {
    disposition: mainNav.has(path) ? "visible" : "contextual",
    reason:
      "Olemassa oleva palvelin-/tietokantapolku; näkyvyys ja toiminto vaativat nykyiset käyttöoikeudet, mahdollisesti tietuevalinnan. Ei uusi live-hyväksyntä.",
  };
}
export function uiRoutes(): UiRoute[] {
  const rows = staticPages.map((path) => ({ path, source: `src/app${path}/page.tsx` }));
  const groups: readonly [string, readonly (readonly string[])[]][] = [
    ["accounts", accountSections],
    ["assets", assetSections],
    ["commercial", commercialSections],
    ["crm", crmSections],
    ["finance", financeSections],
    ["hr", hrSections],
    ["academy", academySections],
    ["production", productionSections],
    ["projects", projectSections],
    ["reports", reports],
    ["admin", adminSections],
    ["sales", salesSections],
    ["organization", organizationSections.map((id) => [id])],
    ["dashboard", dashboards.map((d) => [d.id])],
  ];
  for (const [family, sections] of groups)
    for (const [id] of sections) {
      const path = `/workspace/${family}/${id}`;
      if (!rows.some((row) => row.path === path))
        rows.push({
          path,
          source: `src/app/workspace/${family}/[${family === "dashboard" ? "id" : "section"}]/page.tsx`,
        });
    }
  for (const [id] of portalSections)
    if (id) rows.push({ path: `/portal/${id}`, source: "src/app/portal/[section]/page.tsx" });
  rows.push({
    path: "/workspace/organization/member/[id]",
    source: "src/app/workspace/organization/member/[id]/page.tsx",
  });
  return rows.map((row) => ({ ...row, ...disposition(row.path) })).sort((a, b) => a.path.localeCompare(b.path));
}
export async function pageFiles(dir = "src/app"): Promise<string[]> {
  const items = await readdir(dir, { withFileTypes: true });
  return (
    await Promise.all(
      items.map(async (item) => {
        if (item.isDirectory()) return pageFiles(`${dir}/${item.name}`);
        return item.name === "page.tsx" ? [`${dir}/${item.name}`] : [];
      }),
    )
  )
    .flat()
    .sort();
}
export async function renderAudit() {
  const routes = uiRoutes(),
    pages = await pageFiles();
  const covered = [...new Set(routes.map((row) => row.source))].sort();
  if (JSON.stringify(pages) !== JSON.stringify(covered))
    throw Error("UI route coverage drift; audit new page files before publication");
  const labels = {
    visible: "Näkyvä, oikeusrajattu",
    contextual: "Kontekstuaalinen",
    hidden_incomplete: "Piilotettu: keskeneräinen",
    hidden_duplicate: "Piilotettu: päällekkäinen",
    isolated_demo: "Eristetty demo",
    disabled: "Estetty 404",
  };
  const hidden = routes.filter((row) => row.disposition.startsWith("hidden"));
  return `# Käyttöliittymän reittiauditointi ja navigaation rajaus\n\n## Rajaus ja päätös\n\nAuditoitu julkaisuhaara release/crm-evidence-consolidation-v1, lähtö b39dcea. Tässä raportissa navigaatiosta piilottaminen EI tarkoita URL:n poistamista tai käyttöoikeuden myöntämistä. Kaikki sivut, taustakäsittelijät, tietokantataulut, migraatiot ja RLS/RBAC-säännöt säilyvät. Pelkkää rekisterimerkintää ei tulkita valmiiksi toiminnoksi. Paikallistestien ja live-varmennuksen ero raportoidaan PR:ssä. Tuotantoa ei muuteta.\n\nInventaario: **${pages.length} page.tsx-tiedostoa**, **${routes.length} laajennettua sivureittiä**, joista **${hidden.length} piilotettua** (mukana aiemmassa muutoksessa jo päävalikosta piilotetut), yksi eristetty design-esikatselu ja asiakasportaalin 404-reitit. Dynaaminen jäsenen ID tarkoittaa reittimallia, ei henkilötiedon inventointia. Sivutiedostojen ja tämän inventaarion täydellinen vastaavuus testataan.\n\n## Nyt täydennetty navigaatiosiivoaminen\n\n- Demo-perheiden alivalikot eivät enää linkitä muihin demoihin edes suoraan vanhaan URL:ään saapuneelle käyttäjälle. Turvallinen paluulinkki työpöydälle säilyy. Finance/reports-ajanjaksolinkit poistettu, koska toimivaa raporttilähdettä ei ole. Alkuperäiset suoran URL:n tilanluku- ja valtuutuspolut säilyvät.\n- Keskeneräiset organisaatiohallinnan invites/pending-linkit piilotettu. Todelliset jäsenet, organisaatiotiedot, rooliluku, oikeusmatriisi ja auditointi säilyvät oikeuksien mukaan.\n- approvals on sama tallennettujen tarjousversioiden listaus kuin offers. Päällekkäinen valikkolinkki piilotettu, mutta hyväksyntä- ja sopimuslomakkeet säilyvät tarjouksessa.\n- Myynnin alivalikon rinnakkaiset queue/pipeline/overview/followups ja keskeneräiset contact/discovery/calendar/targets/lost ohjauslinkit korvattu todellisilla työpöytä-, CRM-jono-, kanban- ja tehtävälinkeillä. Alkuperäiset sivut/logiikka eivät muutu reititystasolla.\n- CRM:n tutkimusjono tarkoittaa tuotuja lähderivejä, revenue tietuekohtaista varmennusprosessia ja operations prospektin työvaiheita: eivät ole sama toiminto, eikä niitä poisteta saman aihealueen perusteella. CSV-yritystuonti ja kontaktituonti ovat eri tietolajeja ja säilyvät.\n- /foundation on erillinen dataton suunnitteluesikatselu, johon operatiivinen työtila ei linkitä. Sen dokumentaation sisäiset ankkurit säilyvät; niitä ei lasketa ERP-sivuiksi tai työtilan moduuleiksi.\n\n## Kaikki piilotetut sivut\n\n| Reitti | Syy | Kanoninen toiminto |\n|---|---|---|\n${hidden.map((r) => `| \`${r.path}\` | ${r.reason} | ${r.canonical ? `\`${r.canonical}\`` : "Ei vielä toimivaa vastinetta"} |`).join("\n")}\n\n## Täydellinen sivureittiluettelo\n\n| Reitti | Toteutustaso/navigaatio | Sivutiedosto |\n|---|---|---|\n${routes.map((r) => `| \`${r.path}\` | ${labels[r.disposition]} | \`${r.source}\` |`).join("\n")}\n\n## Muut URL:t, eivät uusia sivuja\n\nNext.js-ohjaukset: / → /workspace; /auth/login → /login; /auth/activate → /auth/invite?activate=true; /dashboard/:path*, /chat/:path*, /mail/:path* → /foundation. Redirect- ja proxy-logiikkaa EI muuteta tässä työssä. /403 ja /404 muodostetaan nykyisessä proxyssa oikeilla tilakoodeilla. /portal/* on edelleen 404. Julkista rekisteröitymistä ei ole. route.ts-käsittelijät (auth, tallennus, organisaationvaihto, PDF) ovat toimintoja eivätkä poistettavia valikkosivuja; ne säilyvät alkuperäisinä.\n\n## Varmentamisen rajat\n\nToiminnallisuus tarkoittaa toteutettua lähdekoodi-/tietokantapolkua, ei lupausta siitä että kaikki live-ympäristön taulut, käyttäjät tai ehdot on hyväksytty. Piilotus ei tee keskeneräistä näkymää valmiiksi. Suoran URL:n oikeustestit säilytetään. Kirjautunut Preview vaatii todellisen sovellusistunnon; fixtuuria ei julkaista kirjautumisohitukseksi. Lopulliset testitulokset ja commit raportoidaan PR #29:ssä.\n`;
}
if (process.argv[1] && resolve(process.argv[1]) === resolve("scripts/ui-route-audit.ts")) {
  renderAudit()
    .then((report) => writeFile("docs/release/UI_ROUTE_AUDIT_V1.md", report))
    .then(() => console.log("Generated complete UI route audit; no remote requests or data writes."))
    .catch(() => {
      console.error("Audit failed: inspect route coverage");
      process.exitCode = 1;
    });
}
