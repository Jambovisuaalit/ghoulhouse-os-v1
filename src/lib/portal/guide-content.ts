export type PortalLocale = "fi" | "en";
export type ServiceCode = "digital_launch" | "social_media";
export function portalLocale(value: unknown): PortalLocale {
  return value === "en" ? "en" : "fi";
}
export function portalPath(path: string, locale: PortalLocale) {
  return path + (locale === "en" ? (path.includes("?") ? "&lang=en" : "?lang=en") : "");
}
const handbook = {
  fi: {
    heading: "Omat palvelusi",
    help: "Käyttöohjeet",
    noServices: "Sinulle ei ole tällä hetkellä osoitettu palveluoikeuksia.",
    start: "Tervetuloa GhoulHouseen",
    dashboard: "Etusivu",
    documents: "Asiakirjat",
    billing: "Laskutus",
    signout: "Kirjaudu ulos",
    review: "Avaa käyttöohjeet uudelleen",
    statusUnavailable: "Asiakaskohtaista tietolähdettä ei ole vielä kytketty. Ota yhteyttä GhoulHouseen.",
    step: "Vaihe",
    next: "Jatka",
    back: "Takaisin",
    finish: "Siirry portaaliin",
    skip: "Ohita nyt",
    ready: "Valmis aloittamaan",
    complete: "Perehdytys suoritettu",
    skipped: "Perehdytys ohitettu",
    pending: "Perehdytys kesken",
    guide: {
      digital_launch: {
        title: "Digital Launch",
        href: "/portal/website",
        short: "Verkkosivuston julkaisu, sisältö ja yhteydenottopolut.",
        steps: [
          "Toimita yrityksesi ajantasaiset yhteystiedot, logo ja hyväksytyt kuvat turvallisesti sovittua kanavaa käyttäen.",
          "Tarkista esikatselulinkki puhelimella ja tietokoneella. Kirjaa korjaustoiveet sivuittain.",
          "Vahvista kirjallisesti hyväksytty sisältö, domain sekä julkaisu. Sivuston tai mainonnan hyväksyntä käsitellään erikseen.",
          "Tarkista julkaistu sivu ja sovitut liidikanavat; ilmoita havaitsemistasi virheistä GhoulHouselle.",
        ],
      },
      social_media: {
        title: "Social Media",
        href: "/portal/social",
        short: "Somesisällöt, materiaalit ja hyväksyntäkierrokset.",
        steps: [
          "Toimita työkuvat, faktat ja kuvien käyttöluvat sovitulla kanavalla. Älä lähetä tarpeettomia henkilötietoja.",
          "Tarkista ehdotetut julkaisut ja tekstit sovitussa hyväksyntäkierroksessa.",
          "Hyväksy julkaisu kirjallisesti tai ilmoita tarkat korjaustoiveet. Julkaiseminen edellyttää sovittuja oikeuksia kanaviin.",
          "Seuraa sovittua julkaisuaikataulua ja raportointia; toimita seuraavan kauden materiaalit ajoissa.",
        ],
      },
    },
    commonSteps: [
      "Tervetuloa",
      "Omat palvelusi",
      "Palvelukohtaiset käyttöohjeet",
      "Hyväksynnät ja yhteydenpito",
      "Valmis aloittamaan",
    ],
    commonCopy: [
      "Perehdytys auttaa käyttämään portaalia. Se ei ole sopimuksen tai kaupallisten ehtojen hyväksyntä.",
      "Alla näkyvät vain yrityksellesi myönnetyt aktiiviset palveluoikeudet.",
      "Tutustu omien palvelujesi työvaiheisiin. Ohjeet ovat myös myöhemmin avattavissa Ohjeet-sivulta.",
      "Pyydä tarvittaessa korjauksia ja vahvista riittävät tiedot kirjallisesti. Ota yhteyttä hello@ghoulhouse.fi.",
      "Perehdytys on valmis, kun vahvistat viimeisen vaiheen. Voit myös ohittaa ja palata ohjeisiin myöhemmin.",
    ],
  },
  en: {
    heading: "Your services",
    help: "User guides",
    noServices: "No service entitlements are currently assigned to you.",
    start: "Welcome to GhoulHouse",
    dashboard: "Home",
    documents: "Documents",
    billing: "Billing",
    signout: "Sign out",
    review: "Reopen user guides",
    statusUnavailable: "The customer-specific data source is not connected yet. Contact GhoulHouse.",
    step: "Step",
    next: "Continue",
    back: "Back",
    finish: "Continue to portal",
    skip: "Skip for now",
    ready: "Ready to get started",
    complete: "Onboarding completed",
    skipped: "Onboarding skipped",
    pending: "Onboarding incomplete",
    guide: {
      digital_launch: {
        title: "Digital Launch",
        href: "/portal/website",
        short: "Website launch, content and enquiry pathways.",
        steps: [
          "Provide current contact details, logo and approved photographs through the agreed secure channel.",
          "Review the preview on mobile and desktop. List feedback by page.",
          "Confirm the approved content, domain and launch in writing. Website and advertising approvals are handled separately.",
          "Check the live website and agreed enquiry channels; report any defects to GhoulHouse.",
        ],
      },
      social_media: {
        title: "Social Media",
        href: "/portal/social",
        short: "Social content, source materials and approvals.",
        steps: [
          "Send project photos, facts and media permissions through the agreed channel. Avoid unnecessary personal data.",
          "Review proposed posts and copy during the agreed approval round.",
          "Approve each post in writing or provide specific revisions. Publishing requires agreed channel access.",
          "Follow the agreed publishing schedule and reporting, and provide next-period materials on time.",
        ],
      },
    },
    commonSteps: [
      "Welcome",
      "Your services",
      "Service-specific user guides",
      "Approvals and communication",
      "Ready to get started",
    ],
    commonCopy: [
      "Onboarding helps you use the portal. It is not approval of any contract or commercial terms.",
      "Only active service entitlements assigned to your company are listed below.",
      "Review the steps for your own services. You can reopen the instructions later on the User guides page.",
      "Request revisions when needed and confirm the relevant details in writing. Contact hello@ghoulhouse.fi.",
      "Onboarding is complete when you confirm the final step. You can also skip and return to the guides later.",
    ],
  },
} as const;
export function portalCopy(locale: PortalLocale) {
  return handbook[locale];
}
export function serviceGuides(services: readonly ServiceCode[], locale: PortalLocale) {
  return [...new Set(services)]
    .filter((s) => s === "digital_launch" || s === "social_media")
    .map((code) => ({ code, ...handbook[locale].guide[code] }));
}
