import { companyNextAction } from "../../src/lib/crm/next-action";
import assert from "node:assert/strict";
import { test } from "node:test";

const base = {
  companyId: "company",
  prospectId: "prospect",
  activeOpportunityId: null,
  mine: true,
  eligible: true,
  create: true,
  update: true,
  hasContact: false,
};
test("company CTA follows contact, follow-up and an authorized active opportunity", () => {
  assert.equal(companyNextAction(base).label, "Kirjaa yhteydenotto");
  assert.equal(companyNextAction(base).href, "#company-contact-action");
  const followup = companyNextAction({ ...base, hasContact: true });
  assert.equal(followup.label, "Aseta jatkotehtävä");
  assert.equal(followup.href, "/workspace/crm/revenue?id=prospect#followup-task");
  const offer = companyNextAction({ ...base, activeOpportunityId: "opportunity" });
  assert.equal(offer.label, "Luo tarjous");
  assert.equal(offer.href, "/workspace/commercial/generator?company=company&opportunity=opportunity");
});
test("blocked, unassigned and read-only contexts never promote a write action", () => {
  for (const context of [
    { ...base, eligible: false, activeOpportunityId: "opportunity" },
    { ...base, mine: false, activeOpportunityId: "opportunity" },
    { ...base, create: false, update: false, activeOpportunityId: "opportunity" },
  ])
    assert.equal(companyNextAction(context).label, "Tarkista yrityksen kelpoisuus");
  assert.equal(companyNextAction({ ...base, create: false, hasContact: true }).label, "Kirjaa yhteydenotto");
  assert.equal(companyNextAction({ ...base, hasContact: null }).label, "Kirjaa yhteydenotto");
});
