import { portalResourceHref } from "../../src/lib/portal/resource-links";
import assert from "node:assert/strict";
import { test } from "node:test";

test("portal links: only explicit public or independently protected resources become links", () => {
  assert.equal(portalResourceHref("public_website", "https://example.com/website"), "https://example.com/website");
  assert.equal(
    portalResourceHref("protected_preview", "https://client-review.vercel.app/preview"),
    "https://client-review.vercel.app/preview",
  );
  for (const [source, url] of [
    ["google_drive", "https://docs.google.com/document/d/hidden"],
    ["protected_preview", "https://example.com/private"],
    ["protected_preview", "https://client-review.vercel.app/preview?token=secret"],
    ["public_website", "javascript:alert(1)"],
    ["public_website", "http://example.com/"],
    ["public_website", "https://a:b@example.com/"],
    ["public_website", "https://example.com/#secret"],
    ["public_website", "https://127.0.0.1/"],
    ["public_website", "https://server.internal/"],
  ])
    assert.equal(portalResourceHref(source, url), null);
});
