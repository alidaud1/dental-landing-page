import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderPage } from "../server/render-page.mjs";
const content = JSON.parse(readFileSync("shared/content.json", "utf8"));
const template =
  '<head><title>Clinic</title><link rel="canonical" href="https://example.com"><script type="application/ld+json">{}</script></head><!--app-start--><div id="root"></div><!--app-end--><noscript>Old phone</noscript>';
test("metadata uses every current treatment and safely embeds content", () => {
  const changed = structuredClone(content);
  changed.clinic.name = "</script><script>injected()</script>";
  const html = renderPage(
    template,
    changed,
    "<main>Patient information</main>",
  );
  assert.ok(html.includes("Patient information"));
  assert.ok(!html.includes(changed.clinic.name));
  const schema = JSON.parse(
    html.match(/application\/ld\+json">(.*?)<\/script>/)[1],
  );
  assert.equal(schema.availableService.length, content.services.length);
  assert.equal(schema.hasMap, content.clinic.mapsUrl);
});
test("no-JavaScript contact details follow published content", () => {
  const changed = structuredClone(content);
  changed.clinic.phone = "+923009999999";
  changed.clinic.phoneDisplay = "New <phone>";
  const html = renderPage(template, changed, "<main>Content</main>");
  assert.match(html, /tel:\+923009999999/);
  assert.match(html, /New &lt;phone&gt;/);
});
test("private staff entry is excluded from indexing", () => {
  const html = renderPage(template, content, "<main>Sign in</main>", "admin");
  assert.match(html, /noindex, follow/);
  assert.match(html, /Staff workspace/);
  assert.ok(!html.includes("application/ld+json"));
});
