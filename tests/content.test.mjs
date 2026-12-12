import { test } from "node:test";
import assert from "node:assert/strict";
import defaults from "../shared/content.json" with { type: "json" };
import { normalizeContent, validateContent } from "../server/content.mjs";
import { renderPage, sitemap, robots } from "../server/render-page.mjs";
import { render } from "../node_modules/.prerender/entry-server.js";
test("legacy content migrates without losing clinic edits or uploaded photographs", () => {
  const legacy = {
    clinic: { name: "Existing clinic", phone: "+923001234567" },
    dentists: [
      {
        id: "dr-farman",
        name: "Existing doctor",
        imageUrl: "/media/0123456789abcdef01234567.webp",
      },
    ],
    gallery: {
      caption: "Existing caption",
      imageUrl: "/media/0123456789abcdef01234567.webp",
      alt: "Existing photo",
    },
  };
  const migrated = normalizeContent(legacy);
  assert.equal(migrated.clinic.name, "Existing clinic");
  assert.equal(migrated.clinic.whatsappPhone, legacy.clinic.phone);
  assert.equal(migrated.dentists[0].name, "Existing doctor");
  assert.equal(migrated.dentists[0].imageUrl, legacy.dentists[0].imageUrl);
  assert.equal(migrated.gallery.images[0].caption, "Existing caption");
  assert.equal(migrated.schemaVersion, 2);
  assert.doesNotThrow(() => validateContent(migrated));
});
test("content supports new doctors, custom categories, removal and intentionally empty collections", () => {
  const content = structuredClone(defaults);
  content.categories = [
    { id: "new-category", label: "New care", note: "Learn more" },
  ];
  content.services = [
    {
      ...defaults.services[0],
      id: "new-service",
      name: "New service",
      group: "new-category",
    },
  ];
  content.dentists = [
    { ...defaults.dentists[0], id: "new-doctor", name: "Dr New", imageUrl: "" },
  ];
  assert.doesNotThrow(() => validateContent(content));
  content.services = [];
  content.categories = [];
  content.dentists = [];
  content.faqs = [];
  content.gallery.images = [];
  content.journeySteps = [];
  assert.doesNotThrow(() => validateContent(content));
  assert.deepEqual(normalizeContent(content).services, []);
  const html = render(content);
  assert.ok(html.includes("appointment"));
  assert.ok(!html.includes('id="services"'));
  assert.ok(!html.includes('id="team"'));
  assert.ok(!html.includes('id="gallery"'));
});
test("editor rejects unsafe links, invalid images, duplicate names and orphaned categories", () => {
  for (const change of [
    (c) => {
      c.clinic.mapsUrl = "javascript:alert(1)";
    },
    (c) => {
      c.dentists[0].imageUrl = "https://remote.invalid/image.png";
    },
    (c) => {
      c.services[1].name = c.services[0].name;
    },
    (c) => {
      c.categories = [];
    },
    (c) => {
      c.appearance.primaryColor = "red;display:none";
    },
    (c) => {
      c.sections = [];
    },
  ]) {
    const content = structuredClone(defaults);
    change(content);
    assert.throws(
      () => validateContent(content),
      (e) => e.status === 400,
    );
  }
});
test("published headings, privacy, SEO, visibility and separate WhatsApp number reach rendered pages", () => {
  const content = structuredClone(defaults);
  content.copy.hero.title = "A client-edited welcome";
  content.privacy.title = "Our privacy policy";
  content.seo.title = "Client search title";
  content.seo.description = "Client description";
  content.seo.siteUrl = "https://example.org";
  content.clinic.whatsappPhone = "+923009999999";
  content.dentists[0].visible = false;
  content.services[0].visible = false;
  const html = render(content);
  assert.ok(html.includes("A client-edited welcome"));
  assert.ok(!html.includes("Portrait of Dr Farman"));
  assert.ok(html.includes("https://wa.me/923009999999"));
  const page = renderPage(
    '<head><title>Old</title><meta name="description" content="Old description"><link rel="canonical" href="https://old.example"><script type="application/ld+json">{}</script></head><!--app-start--><!--app-end-->',
    content,
    html,
  );
  assert.ok(page.includes("<title>Client search title</title>"));
  assert.ok(page.includes('content="Client description"'));
  assert.ok(sitemap(content).includes("https://example.org/"));
  assert.ok(robots(content).includes("https://example.org/sitemap.xml"));
  assert.ok(page.includes('href="https://example.org/"'));
  assert.equal((page.match(/name="description"/g) || []).length, 1);
  assert.ok(!page.includes('content="Old description"'));
  const schema = JSON.parse(
    page.match(/application\/ld\+json">(.*?)<\/script>/)[1],
  );
  assert.equal(schema.availableService.length, 11);
  assert.ok(render(content, "privacy").includes("Our privacy policy"));
});
