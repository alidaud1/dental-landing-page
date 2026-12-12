const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
/** Escape embedded data independently of HTML text escaping performed by React. */
const serialize = (value) => JSON.stringify(value).replace(/</g, "\\u003c");
export function renderPage(template, content, markup, page = "home") {
  const origin = content.seo.siteUrl.replace(/\/$/, "");
  const schema = {
    "@context": "https://schema.org",
    "@type": "Dentist",
    name: content.clinic.name,
    url: `${origin}/`,
    telephone: content.clinic.phone,
    hasMap: content.clinic.mapsUrl,
    address: {
      "@type": "PostalAddress",
      streetAddress: content.clinic.street,
      addressLocality: content.clinic.locality,
      postalCode: content.clinic.postalCode,
      addressCountry: "PK",
    },
    availableService: content.services
      .filter((s) => s.visible)
      .map((s) => ({
        "@type": "MedicalProcedure",
        name: s.name,
      })),
  };
  let html = template.replace(
    /<!--app-start-->[\s\S]*?<!--app-end-->/,
    () =>
      `<!--app-start--><div id="root">${markup}</div><script type="application/json" id="site-content">${serialize(content)}</script><!--app-end-->`,
  );
  html = html.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    () =>
      page === "home"
        ? `<script type="application/ld+json">${serialize(schema)}</script>`
        : "",
  );
  html = html.replace(
    /<noscript>[\s\S]*?<\/noscript>/,
    () =>
      `<noscript><style>.appointment-form{display:none}</style><p style="padding:20px;text-align:center">To arrange a visit, <a href="tel:${content.clinic.phone}">call ${escapeHtml(content.clinic.phoneDisplay)}</a> ${content.clinic.whatsappEnabled ? `or <a href="https://wa.me/${(content.clinic.whatsappPhone || content.clinic.phone).replace(/\D/g, "")}">message the clinic on WhatsApp</a>` : ""}. The online form needs JavaScript.</p></noscript>`,
  );
  const title =
    page === "home"
      ? content.seo.title
      : `${page === "privacy" ? content.privacy.title : "Staff workspace"} | ${content.clinic.name}`;
  html = html.replace(
    /<title>[\s\S]*?<\/title>/,
    () => `<title>${escapeHtml(title)}</title>`,
  );
  const pageUrl = `${origin}/${page === "home" ? "" : page}`;
  html = html.replace(
    /<link rel="canonical"[^>]+>/,
    () => `<link rel="canonical" href="${escapeHtml(pageUrl)}" />`,
  );
  const meta = (attribute, key, value) => {
    const tag = `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`;
    const pattern = new RegExp(`<meta\\s+${attribute}="${key}"[^>]*>`, "g");
    html = pattern.test(html)
      ? html.replace(pattern, () => tag)
      : html.replace("<head>", () => `<head>${tag}`);
  };
  meta("name", "description", content.seo.description);
  meta("name", "theme-color", content.appearance.primaryColor);
  meta("property", "og:url", pageUrl);
  meta("property", "og:title", title);
  meta("property", "og:site_name", content.clinic.name);
  meta("property", "og:description", content.seo.description);
  meta(
    "property",
    "og:image",
    content.seo.shareImageUrl
      ? `${origin}${content.seo.shareImageUrl}`
      : `${origin}/og-image.jpg`,
  );
  meta("property", "og:image:alt", content.seo.shareImageAlt);
  const favicon = content.seo.faviconUrl || "/favicon.svg";
  html = html.replace(
    /<link rel="icon"[^>]+>/,
    () => `<link rel="icon" href="${escapeHtml(favicon)}" />`,
  );
  html = html.replace(
    /<link rel="apple-touch-icon"[^>]+>/,
    () => `<link rel="apple-touch-icon" href="${escapeHtml(favicon)}" />`,
  );
  if (page !== "home")
    html = html.replace(
      "<head>",
      '<head><meta name="robots" content="noindex, follow" />',
    );
  return html;
}

export function sitemap(content) {
  const origin = escapeHtml(new URL(content.seo.siteUrl).origin);
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>`;
}
export function robots(content) {
  return `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /?preview=\n\nSitemap: ${new URL(content.seo.siteUrl).origin}/sitemap.xml\n`;
}
