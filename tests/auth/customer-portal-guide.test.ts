import { portalCopy, portalLocale, portalPath, serviceGuides } from "../../src/lib/portal/guide-content";
import { PORTAL_PROTECTED_PATHS, PORTAL_PUBLIC_PATHS, portalPreviewEnabled } from "../../src/lib/portal/release";
import assert from "node:assert/strict";
import { test } from "node:test";

test("service rights are projected consistently in both languages without unknown services", () => {
  for (const locale of ["fi", "en"] as const) {
    assert.deepEqual(serviceGuides([], locale), []);
    assert.deepEqual(
      serviceGuides(["digital_launch"], locale).map((x) => x.code),
      ["digital_launch"],
    );
    assert.deepEqual(
      serviceGuides(["social_media"], locale).map((x) => x.href),
      ["/portal/social"],
    );
    assert.equal(serviceGuides(["digital_launch", "digital_launch", "social_media"], locale).length, 2);
    for (const g of serviceGuides(["digital_launch", "social_media"], locale)) assert.equal(g.steps.length, 4);
    assert.equal(portalCopy(locale).commonSteps.length, 5);
  }
  assert.notEqual(portalCopy("fi").guide.digital_launch.steps[0], portalCopy("en").guide.digital_launch.steps[0]);
  assert.equal(portalLocale("../bad"), "fi");
  assert.equal(portalPath("/portal/onboarding?review=1", "en"), "/portal/onboarding?review=1&lang=en");
});
test("default and production portal stay closed; exact Preview flag enables explicit routes only", () => {
  assert.equal(portalPreviewEnabled({}), false);
  assert.equal(portalPreviewEnabled({ GH_OS_CUSTOMER_PORTAL_PREVIEW: "true", VERCEL_ENV: "production" }), false);
  assert.equal(portalPreviewEnabled({ GH_OS_CUSTOMER_PORTAL_ENABLED: "true", VERCEL_ENV: "production" }), true);
  assert.equal(portalPreviewEnabled({ GH_OS_CUSTOMER_PORTAL_ENABLED: "true", VERCEL_ENV: "preview" }), false);
  assert.equal(portalPreviewEnabled({ GH_OS_CUSTOMER_PORTAL_PREVIEW: "true", VERCEL_ENV: "preview" }), true);
  assert.equal(portalPreviewEnabled({ GH_OS_CUSTOMER_PORTAL_PREVIEW: "true", GH_OS_PORTAL_LOCAL_QA: "true" }), true);
  assert.equal(PORTAL_PUBLIC_PATHS.has("/portal/website"), false);
  assert.equal(PORTAL_PROTECTED_PATHS.has("/portal/website"), true);
  assert.equal(PORTAL_PROTECTED_PATHS.has("/portal/social"), true);
  assert.equal(PORTAL_PROTECTED_PATHS.has("/portal/unknown"), false);
});
