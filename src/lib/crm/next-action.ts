type CompanyActionContext = {
  companyId: string;
  prospectId: string | null;
  activeOpportunityId: string | null;
  mine: boolean;
  eligible: boolean;
  create: boolean;
  update: boolean;
  hasContact: boolean | null;
};

// Navigation only. The destination retains its own tenant, permission and approval checks.
export function companyNextAction(context: CompanyActionContext) {
  const { companyId, prospectId, activeOpportunityId, mine, eligible, create, update, hasContact } = context;
  if (mine && eligible && create && activeOpportunityId) {
    return {
      label: "Luo tarjous",
      href: `/workspace/commercial/generator?company=${companyId}&opportunity=${activeOpportunityId}`,
      description:
        "Valmistele tarjous omasta hyväksytystä myyntimahdollisuudesta. Tarjousta ei lähetetä automaattisesti.",
    };
  }
  if (mine && eligible && create && prospectId && hasContact) {
    return {
      label: "Aseta jatkotehtävä",
      href: `/workspace/crm/revenue?id=${prospectId}#followup-task`,
      description: "Kirjaa seuraava tehtävä ja määräpäivä. Tehtävä ei itsessään anna kontaktointilupaa.",
    };
  }
  if (mine && eligible && update) {
    return {
      label: "Kirjaa yhteydenotto",
      href: "#company-contact-action",
      description: "Avaa tapahtumalomake ja kirjaa toteutunut yhteydenotto. Viestiä tai puhelua ei lähetetä.",
    };
  }
  return {
    label: "Tarkista yrityksen kelpoisuus",
    href: `/workspace/crm/revenue?company=${companyId}`,
    description: "Tarkista vastuu, kontaktointikelpoisuus ja hyväksynnät ennen myyntitoimia.",
  };
}
