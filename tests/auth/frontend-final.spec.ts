import { expect, test } from "@playwright/test";
import { join } from "node:path";
import { PERMISSIONS } from "../../src/lib/auth/authorization";

import { accountSections } from "../../src/lib/accounts/registry";
import { assetSections } from "../../src/lib/assets/registry";
import { commercialSections } from "../../src/lib/commercial/registry";
import { crmSections } from "../../src/lib/crm/registry";
import { financeSections } from "../../src/lib/finance/registry";
import { hrSections } from "../../src/lib/hr/registry";
import { productionSections } from "../../src/lib/production/registry";
import { projectSections } from "../../src/lib/projects/registry";
import { salesSections } from "../../src/lib/sales/registry";
import { academySections } from "../../src/lib/hr/registry";
import { reports } from "../../src/lib/reporting/registry";
import { adminSections } from "../../src/lib/reporting/registry";
import { dashboards } from "../../src/lib/dashboard/registry";
const fixtureURL = process.env.GH_TEST_AUTH_URL;
if (!fixtureURL || new URL(fixtureURL).hostname !== "127.0.0.1") throw new Error("Local fixture required");
const control = (body: Record<string, unknown>) => fetch(`${fixtureURL}/_control`, { method: "POST", body: JSON.stringify(body) });
const routes = ["/workspace","/workspace/crm/overview","/workspace/sales/overview","/workspace/commercial/catalog","/workspace/accounts/overview","/workspace/projects/overview","/workspace/production/overview","/workspace/assets/grid","/workspace/finance/overview","/workspace/hr/overview","/workspace/academy/overview","/workspace/reports/ceo","/workspace/admin/health","/workspace/organization/overview","/workspace/profile","/workspace/settings"];
const sizes = [[1920,1080],[1440,900],[1280,800],[768,1024],[390,844],[360,800]] as const;
for (const [width,height] of sizes) {
  for (const theme of ["light","dark"]) {
    test(`module smoke ${width}x${height} ${theme}`, async ({page},info) => {
      await control({reset:true, permissions:[]});
      await control({permissions:PERMISSIONS});
      const account = await fetch(`${fixtureURL}/_fixture`).then(r=>r.json());
      await page.setViewportSize({width,height});
      await page.goto("/login");
      await page.getByLabel("Sähköposti",{exact:true}).fill(account.email);
      await page.getByLabel("Salasana",{exact:true}).fill(account.password);
      await page.getByRole("button",{name:"Kirjaudu sisään"}).click();
      await page.getByLabel("Organisaatio",{exact:true}).selectOption(account.orgA);
      await page.getByRole("button",{name:"Vaihda organisaatio"}).click();
      await page.evaluate(t=>localStorage.setItem("gh-os-theme",t),theme);
      const errors:string[]=[];
      page.on("pageerror",e=>errors.push(e.message));
      page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
      for(const path of routes){
        const response=await page.goto(path);
        const name=path.replaceAll("/","-").slice(1);
        await page.screenshot({path:info.outputPath(`${name}.png`),fullPage:true});
        expect.soft(response?.status(),path).toBe(200);
        expect.soft(new URL(page.url()).pathname,path).toBe(path);
        expect.soft(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path).toBe(true);
        expect.soft(await page.evaluate(()=>document.documentElement.classList.contains("dark")),path).toBe(theme==="dark");
        await page.addScriptTag({path:join(process.cwd(),"node_modules/axe-core/axe.min.js")});
        const issues=await page.evaluate(async()=>{const axe=(window as unknown as {axe:{run(options:unknown):Promise<{violations:{id:string}[]}>}}).axe;return (await axe.run({runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}})).violations.map(v=>v.id);});
        expect.soft(issues,path).toEqual([]);
      }
      expect(errors).toEqual([]);
      await control({permissions:[]});
      for(const path of ["/workspace/hr/overview","/workspace/finance/overview","/workspace/admin/health","/workspace/reports/ceo"]){
        await page.goto(path);await expect.soft(page).toHaveURL(/\/403$/);
      }
      for(const path of ["/portal","/portal/approvals"]){expect((await page.request.get(path)).status()).toBe(404);}
    });
  }
}

const subroutes = [...accountSections.map(([id]) => `/workspace/accounts/${id}`),
...assetSections.map(([id]) => `/workspace/assets/${id}`),
...commercialSections.map(([id]) => `/workspace/commercial/${id}`),
...crmSections.map(([id]) => `/workspace/crm/${id}`),
...financeSections.map(([id]) => `/workspace/finance/${id}`),
...hrSections.map(([id]) => `/workspace/hr/${id}`),
...productionSections.map(([id]) => `/workspace/production/${id}`),
...projectSections.map(([id]) => `/workspace/projects/${id}`),
...salesSections.map(([id]) => `/workspace/sales/${id}`),
...academySections.map(([id]) => `/workspace/academy/${id}`),
...reports.map(([id]) => `/workspace/reports/${id}`),
...adminSections.map(([id]) => `/workspace/admin/${id}`), ...dashboards.map(d=>`/workspace/dashboard/${d.id}`), ...["overview","members","invites","roles","permissions","pending","audit"].map(id=>`/workspace/organization/${id}`)];
test("registered subroutes resolve for authorized fixture", async ({page})=>{
 await control({reset:true}); await control({permissions:PERMISSIONS});
 const account=await fetch(`${fixtureURL}/_fixture`).then(r=>r.json());
 await page.goto("/login"); await page.getByLabel("Sähköposti",{exact:true}).fill(account.email); await page.getByLabel("Salasana",{exact:true}).fill(account.password); await page.getByRole("button",{name:"Kirjaudu sisään"}).click(); await page.getByLabel("Organisaatio",{exact:true}).selectOption(account.orgA); await page.getByRole("button",{name:"Vaihda organisaatio"}).click();
 for (const path of new Set(subroutes)) {
   // Navigate through a fresh document even if the previous route redirected here.
   await page.goto("about:blank");
   const response = await page.goto(path);
   expect.soft(response?.status(), path).toBe(200);
   await expect.soft(page).toHaveURL(new RegExp(`${path}import { expect, test } from "@playwright/test";
import { join } from "node:path";
import { PERMISSIONS } from "../../src/lib/auth/authorization";

import { accountSections } from "../../src/lib/accounts/registry";
import { assetSections } from "../../src/lib/assets/registry";
import { commercialSections } from "../../src/lib/commercial/registry";
import { crmSections } from "../../src/lib/crm/registry";
import { financeSections } from "../../src/lib/finance/registry";
import { hrSections } from "../../src/lib/hr/registry";
import { productionSections } from "../../src/lib/production/registry";
import { projectSections } from "../../src/lib/projects/registry";
import { salesSections } from "../../src/lib/sales/registry";
import { academySections } from "../../src/lib/hr/registry";
import { reports } from "../../src/lib/reporting/registry";
import { adminSections } from "../../src/lib/reporting/registry";
import { dashboards } from "../../src/lib/dashboard/registry";
const fixtureURL = process.env.GH_TEST_AUTH_URL;
if (!fixtureURL || new URL(fixtureURL).hostname !== "127.0.0.1") throw new Error("Local fixture required");
const control = (body: Record<string, unknown>) => fetch(`${fixtureURL}/_control`, { method: "POST", body: JSON.stringify(body) });
const routes = ["/workspace","/workspace/crm/overview","/workspace/sales/overview","/workspace/commercial/catalog","/workspace/accounts/overview","/workspace/projects/overview","/workspace/production/overview","/workspace/assets/grid","/workspace/finance/overview","/workspace/hr/overview","/workspace/academy/overview","/workspace/reports/ceo","/workspace/admin/health","/workspace/organization/overview","/workspace/profile","/workspace/settings"];
const sizes = [[1920,1080],[1440,900],[1280,800],[768,1024],[390,844],[360,800]] as const;
for (const [width,height] of sizes) {
  for (const theme of ["light","dark"]) {
    test(`module smoke ${width}x${height} ${theme}`, async ({page},info) => {
      await control({reset:true, permissions:[]});
      await control({permissions:PERMISSIONS});
      const account = await fetch(`${fixtureURL}/_fixture`).then(r=>r.json());
      await page.setViewportSize({width,height});
      await page.goto("/login");
      await page.getByLabel("Sähköposti",{exact:true}).fill(account.email);
      await page.getByLabel("Salasana",{exact:true}).fill(account.password);
      await page.getByRole("button",{name:"Kirjaudu sisään"}).click();
      await page.getByLabel("Organisaatio",{exact:true}).selectOption(account.orgA);
      await page.getByRole("button",{name:"Vaihda organisaatio"}).click();
      await page.evaluate(t=>localStorage.setItem("gh-os-theme",t),theme);
      const errors:string[]=[];
      page.on("pageerror",e=>errors.push(e.message));
      page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
      for(const path of routes){
        const response=await page.goto(path);
        const name=path.replaceAll("/","-").slice(1);
        await page.screenshot({path:info.outputPath(`${name}.png`),fullPage:true});
        expect.soft(response?.status(),path).toBe(200);
        expect.soft(new URL(page.url()).pathname,path).toBe(path);
        expect.soft(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path).toBe(true);
        expect.soft(await page.evaluate(()=>document.documentElement.classList.contains("dark")),path).toBe(theme==="dark");
        await page.addScriptTag({path:join(process.cwd(),"node_modules/axe-core/axe.min.js")});
        const issues=await page.evaluate(async()=>{const axe=(window as unknown as {axe:{run(options:unknown):Promise<{violations:{id:string}[]}>}}).axe;return (await axe.run({runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]}})).violations.map(v=>v.id);});
        expect.soft(issues,path).toEqual([]);
      }
      expect(errors).toEqual([]);
      await control({permissions:[]});
      for(const path of ["/workspace/hr/overview","/workspace/finance/overview","/workspace/admin/health","/workspace/reports/ceo"]){
        await page.goto(path);await expect.soft(page).toHaveURL(/\/403$/);
      }
      for(const path of ["/portal","/portal/approvals"]){expect((await page.request.get(path)).status()).toBe(404);}
    });
  }
}

const subroutes = [...accountSections.map(([id]) => `/workspace/accounts/${id}`),
...assetSections.map(([id]) => `/workspace/assets/${id}`),
...commercialSections.map(([id]) => `/workspace/commercial/${id}`),
...crmSections.map(([id]) => `/workspace/crm/${id}`),
...financeSections.map(([id]) => `/workspace/finance/${id}`),
...hrSections.map(([id]) => `/workspace/hr/${id}`),
...productionSections.map(([id]) => `/workspace/production/${id}`),
...projectSections.map(([id]) => `/workspace/projects/${id}`),
...salesSections.map(([id]) => `/workspace/sales/${id}`),
...academySections.map(([id]) => `/workspace/academy/${id}`),
...reports.map(([id]) => `/workspace/reports/${id}`),
...adminSections.map(([id]) => `/workspace/admin/${id}`), ...dashboards.map(d=>`/workspace/dashboard/${d.id}`), ...["overview","members","invites","roles","permissions","pending","audit"].map(id=>`/workspace/organization/${id}`)];
test("registered subroutes resolve for authorized fixture", async ({page})=>{
 await control({reset:true}); await control({permissions:PERMISSIONS});
 const account=await fetch(`${fixtureURL}/_fixture`).then(r=>r.json());
 await page.goto("/login"); await page.getByLabel("Sähköposti",{exact:true}).fill(account.email); await page.getByLabel("Salasana",{exact:true}).fill(account.password); await page.getByRole("button",{name:"Kirjaudu sisään"}).click(); await page.getByLabel("Organisaatio",{exact:true}).selectOption(account.orgA); await page.getByRole("button",{name:"Vaihda organisaatio"}).click();
 ));
 }
});

test("permission isolation and immediate revocation on the same session", async ({ page }) => {
  await control({ reset: true });
  const account = await fetch(`${fixtureURL}/_fixture`).then((response) => response.json());
  await page.goto("/login");
  await page.getByLabel("Sähköposti", { exact: true }).fill(account.email);
  await page.getByLabel("Salasana", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Kirjaudu sisään" }).click();
  await page.getByLabel("Organisaatio", { exact: true }).selectOption(account.orgA);
  await page.getByRole("button", { name: "Vaihda organisaatio" }).click();
  const cases = [
    ["hr.read", "/workspace/hr/overview", "Henkilöstö"],
    ["finance.read", "/workspace/finance/overview", "Talous"],
    ["technical.read", "/workspace/admin/health", "Järjestelmänhallinta"],
    ["management.read", "/workspace/reports/ceo", "Raportointi"],
  ] as const;
  for (const [permission, allowedPath] of cases) {
    expect((await control({ permissions: [permission] })).ok).toBe(true);
    for (const [, path, navigation] of cases) {
      await page.goto(path);
      if (path === allowedPath) {
        await expect(page).toHaveURL(new RegExp(`${path}$`));
        await expect(page.getByRole("navigation", { name: navigation, exact: true })).toBeVisible();
      } else {
        await expect(page).toHaveURL(/\/403$/);
        await expect(page.getByRole("heading", { name: "Käyttöoikeus puuttuu" })).toBeVisible();
        await expect(page.getByRole("navigation", { name: navigation, exact: true })).toHaveCount(0);
      }
    }
    expect((await control({ permissions: [] })).ok).toBe(true);
    await page.goto(allowedPath);
    await expect(page).toHaveURL(/\/403$/);
    await expect(page.getByRole("heading", { name: "Käyttöoikeus puuttuu" })).toBeVisible();
  }
});
