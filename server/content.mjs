import defaults from "../shared/content.json" with { type: "json" };
const socialTemplate = { id: "", label: "", url: "" };
function merge(base, value) {
  if (Array.isArray(base))
    return Array.isArray(value)
      ? value.map((item) => merge(base[0] || socialTemplate, item))
      : structuredClone(base);
  if (base && typeof base === "object")
    return Object.fromEntries(
      Object.entries(base).map(([key, fallback]) => [
        key,
        merge(fallback, value?.[key]),
      ]),
    );
  return value === undefined ? base : value;
}
export function normalizeContent(value = {}) {
  const content = merge(defaults, value);
  if (value.schemaVersion !== 2) {
    content.schemaVersion = 2;
    content.clinic.whatsappPhone =
      value.clinic?.whatsappPhone ||
      value.clinic?.phone ||
      defaults.clinic.phone;
    content.dentists = content.dentists.map((d) => ({
      ...d,
      imageUrl:
        d.imageUrl ||
        defaults.dentists.find((p) => p.id === d.id)?.imageUrl ||
        "",
    }));
    if (value.gallery && !value.gallery.images)
      content.gallery.images = [
        {
          ...defaults.gallery.images[0],
          ...Object.fromEntries(
            ["caption", "alt"]
              .filter((k) => typeof value.gallery[k] === "string")
              .map((k) => [k, value.gallery[k]]),
          ),
          imageUrl:
            value.gallery.imageUrl || defaults.gallery.images[0].imageUrl,
        },
      ];
  }
  return content;
}
function invalid(message) {
  throw Object.assign(new Error(message), { status: 400 });
}
export function validImage(value) {
  return (
    value === "" ||
    (typeof value === "string" &&
      (/^\/media\/[a-f0-9]{24}\.(png|jpg|webp)$/.test(value) ||
        /^\/images\/(dr-farman|dr-usama-rehman|dr-adnan|treatment-room)\.webp$/.test(
          value,
        )))
  );
}
function link(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}
export function validateContent(content) {
  function check(base, value, path = "content") {
    if (Array.isArray(base)) {
      if (!Array.isArray(value) || value.length > 100)
        invalid(`${path}: use at most 100 items.`);
      const ids = new Set();
      for (const item of value) {
        check(base[0] || socialTemplate, item, path);
        if (
          !item.id ||
          !/^[a-zA-Z0-9-]{1,80}$/.test(item.id) ||
          ids.has(item.id)
        )
          invalid(`${path}: items must have different identifiers.`);
        ids.add(item.id);
      }
    } else if (base && typeof base === "object") {
      if (!value || typeof value !== "object" || Array.isArray(value))
        invalid(`Check ${path}.`);
      for (const [key, field] of Object.entries(base))
        check(field, value[key], `${path}.${key}`);
    } else if (typeof base === "string") {
      if (
        typeof value !== "string" ||
        value.length > 6000 ||
        [...value].some(
          (c) => c.charCodeAt(0) < 32 && !["\n", "\r", "\t"].includes(c),
        )
      )
        invalid(`${path}: use plain text, up to 6,000 characters.`);
      if (
        /imageUrl|logoUrl|faviconUrl|shareImageUrl/.test(path) &&
        !validImage(value)
      )
        invalid(`${path}: choose an uploaded image.`);
    } else if (typeof value !== typeof base) invalid(`Check ${path}.`);
  }
  check(defaults, content);
  if (content.schemaVersion !== 2) invalid("Unsupported content file version.");
  const clinic = content.clinic;
  if (!clinic.name.trim() || !clinic.responseNote.trim())
    invalid("Clinic name and appointment response message are required.");
  if (
    !/^\+\d{10,15}$/.test(clinic.phone) ||
    (clinic.whatsappPhone && !/^\+\d{10,15}$/.test(clinic.whatsappPhone))
  )
    invalid(
      "Enter phone and WhatsApp numbers in international format, for example +923151932127.",
    );
  if (
    !link(clinic.mapsUrl) ||
    (clinic.reviewUrl && !link(clinic.reviewUrl)) ||
    !link(content.seo.siteUrl)
  )
    invalid(
      "Use complete HTTPS links for Maps, reviews and the website address.",
    );
  if (clinic.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clinic.email))
    invalid("Enter a valid contact email address.");
  const siteUrl = new URL(content.seo.siteUrl);
  if (siteUrl.pathname !== "/" || siteUrl.search || siteUrl.hash)
    invalid(
      "Use the main website address without a page path, query or section anchor.",
    );
  if (!content.seo.title.trim() || !content.seo.description.trim())
    invalid("Enter a search title and description.");
  if (content.socialLinks.some((s) => !s.label.trim() || !link(s.url)))
    invalid("Social links need a name and HTTPS address.");
  for (const field of ["primaryColor", "backgroundColor", "accentColor"])
    if (!/^#[a-f0-9]{6}$/i.test(content.appearance[field]))
      invalid("Choose valid six-digit colours.");
  const sectionIds = defaults.sections.map((s) => s.id);
  if (
    content.sections.length !== sectionIds.length ||
    content.sections.some((s) => !sectionIds.includes(s.id))
  )
    invalid(
      "Keep the existing page sections; use visibility to hide a section.",
    );
  for (const list of ["services", "dentists"]) {
    const names = content[list].map((s) => s.name.trim().toLowerCase());
    if (names.some((n) => !n) || new Set(names).size !== names.length)
      invalid(
        `Give each ${list === "dentists" ? "doctor" : "service"} a different name.`,
      );
  }
  if (
    content.services.some(
      (s) => !content.categories.some((g) => g.id === s.group),
    )
  )
    invalid(
      "Choose an existing category for every service before deleting a category.",
    );
  if (
    content.services.some(
      (s) => !["healthy", "cleaning", "filling", "crown"].includes(s.mode),
    )
  )
    invalid("Choose a valid service illustration.");
  const reserved = ["home", "main", "appointment", "contact", ...sectionIds];
  if (content.services.some((s) => reserved.includes(s.id)))
    invalid("A service identifier conflicts with a page section.");
  if (
    content.categories.some((c) => !c.label.trim()) ||
    content.faqs.some((f) => !f.question.trim() || !f.answer.trim())
  )
    invalid("Complete the category labels and FAQ questions and answers.");
  if (content.gallery.images.some((i) => !i.imageUrl || !i.alt.trim()))
    invalid("Each gallery photo needs an image and a short description.");
  return merge(defaults, content);
}
