import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { SiteContent } from "../lib/siteContent";
import { api } from "../lib/adminApi";
import { useOverlay } from "../hooks/useOverlay";
type Item = Record<string, string | boolean>;
type Path = (string | number)[];
const labels: Record<string, string> = {
  name: "Name",
  bio: "About this doctor",
  qualifications: "Qualifications",
  role: "Role / specialty",
  description: "Description",
  group: "Category",
  mode: "Tooth illustration",
  imageUrl: "Photo",
  imageAlt: "Photo description",
  alt: "Photo description",
  visible: "Show on website",
  inMenu: "Show in main menu",
  label: "Label",
  title: "Heading",
  titleAccent: "Heading in accent font",
  eyebrow: "Small heading",
  note: "Note",
  text: "Text",
  body: "Text",
  caption: "Caption",
  question: "Question",
  answer: "Answer",
  phone: "Phone number (international format)",
  phoneDisplay: "Phone number (display)",
  whatsappPhone: "WhatsApp number (international format)",
  whatsappEnabled: "Show WhatsApp contact buttons",
  whatsappMessage: "Default WhatsApp message",
  email: "Public contact email (optional)",
  namePlaceholder: "Name example",
  mapsUrl: "Google Maps link",
  hours: "Opening hours",
  hoursNote: "Availability note",
  holidayNotice: "Holiday or closure notice",
  privacyRetention: "Privacy and retention information",
  responseNote: "Appointment response message",
  feesNote: "Fees information",
  accessibilityNote: "Parking and accessibility",
  reviewUrl: "Patient review profile (optional)",
  logoUrl: "Clinic logo",
  brandTitle: "Logo name",
  brandSubtitle: "Logo subtitle",
  siteUrl: "Live website address",
  shareImageUrl: "Social sharing image",
  shareImageAlt: "Sharing image description",
  faviconUrl: "Browser icon",
  show3d: "Enable interactive 3D teeth",
  primaryColor: "Main colour",
  backgroundColor: "Background colour",
  accentColor: "Accent colour",
  url: "Website link",
  tagline: "Short description",
};
const nice = (key: string) =>
  labels[key] ||
  key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
const menus = [
  ["clinic", "Clinic details", "Phone, address, hours and announcements"],
  ["home", "Home page", "Welcome message and page sections"],
  ["services", "Services", "Add, edit or remove treatments"],
  ["doctors", "Doctors", "Team profiles and photographs"],
  ["photos", "Photos", "Clinic gallery and captions"],
  ["faqs", "FAQs", "Questions and answers"],
  ["booking", "Contact & booking", "Contact section and form wording"],
  ["navigation", "Header & footer", "Navigation, footer and social links"],
  ["privacy", "Privacy notice", "Privacy information and contact text"],
  ["design", "Design & search", "Logo, colours, 3D and search appearance"],
  ["backups", "Backups", "Download, import or restore content"],
];
export function ContentEditor({
  draft,
  setDraft,
  busy,
  dirty,
  onPublish,
  onDiscard,
  revisions,
  onRestore,
}: {
  draft: SiteContent;
  setDraft: (content: SiteContent) => void;
  busy: boolean;
  dirty: boolean;
  onPublish: () => void;
  onDiscard: () => void;
  revisions: { version: number; savedAt: string }[];
  onRestore: (version: number) => void;
}) {
  const [tab, setTab] = useState("clinic");
  const [open, setOpen] = useState("");
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState(false);
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const previewPanel = useRef<HTMLDivElement>(null);
  const closePreview = useCallback(() => setPreview(false), []);
  useOverlay(preview, closePreview, previewPanel);
  const update = (path: Path, value: unknown) => {
    const next = structuredClone(draft);
    let target: Record<string | number, unknown> = next as unknown as Record<
      string,
      unknown
    >;
    for (const key of path.slice(0, -1))
      target = target[key] as Record<string | number, unknown>;
    target[path[path.length - 1]] = value;
    setDraft(next);
  };
  useEffect(() => {
    if (!preview) return;
    const ready = (e: MessageEvent) => {
      if (
        e.origin === location.origin &&
        e.source === frame.current?.contentWindow &&
        e.data?.type === "clinic-preview-ready"
      )
        frame.current?.contentWindow?.postMessage(
          { type: "clinic-preview", content: draft },
          location.origin,
        );
    };
    window.addEventListener("message", ready);
    frame.current?.contentWindow?.postMessage(
      { type: "clinic-preview", content: draft },
      location.origin,
    );
    return () => window.removeEventListener("message", ready);
  }, [preview, draft]);
  const upload = async (file: File, path: Path) => {
    if (file.size > 3 * 1024 * 1024) {
      setMessage("Choose a PNG, JPEG or WebP smaller than 3 MB.");
      return;
    }
    setUploading(true);
    setMessage("Uploading image…");
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const result = await api("media", "POST", { data });
      update(path, result.url);
      setMessage("Image ready. Publish when you are happy with your changes.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setUploading(false);
    }
  };
  const fields = (
    object: Record<string, unknown>,
    path: Path,
    omit: string[] = [],
  ) =>
    Object.entries(object)
      .filter(([key]) => !["id", "icon", "mapsVerified", ...omit].includes(key))
      .map(([key, value]) => {
        if (Array.isArray(value) || typeof value === "object") return null;
        const fieldPath = [...path, key];
        if (typeof value === "boolean")
          return (
            <label className="cms-checkbox" key={key}>
              <input
                type="checkbox"
                checked={value}
                onChange={(e) => update(fieldPath, e.target.checked)}
              />
              {nice(key)}
            </label>
          );
        if (
          ["imageUrl", "logoUrl", "faviconUrl", "shareImageUrl"].includes(key)
        )
          return (
            <div className="cms-image-field" key={key}>
              <span>{nice(key)}</span>
              {value ? (
                <img src={String(value)} alt="Current image" />
              ) : (
                <p>No image selected</p>
              )}
              <label className="cms-upload">
                <Upload size={16} />
                Choose image
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploading || busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void upload(file, fieldPath);
                    e.target.value = "";
                  }}
                />
              </label>
              {Boolean(value) && (
                <button
                  type="button"
                  className="action-text"
                  onClick={() => update(fieldPath, "")}
                >
                  Remove image
                </button>
              )}
            </div>
          );
        if (key === "group")
          return (
            <label key={key}>
              {nice(key)}
              <select
                value={String(value)}
                onChange={(e) => update(fieldPath, e.target.value)}
              >
                <option value="">Choose category</option>
                {draft.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          );
        if (key === "mode")
          return (
            <label key={key}>
              {nice(key)}
              <select
                value={String(value)}
                onChange={(e) => update(fieldPath, e.target.value)}
              >
                {[
                  ["healthy", "Healthy tooth"],
                  ["cleaning", "Cleaning"],
                  ["filling", "Filling"],
                  ["crown", "Crown"],
                ].map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          );
        if (key.endsWith("Color"))
          return (
            <label key={key}>
              {nice(key)}
              <input
                type="color"
                value={String(value)}
                onChange={(e) => update(fieldPath, e.target.value)}
              />
            </label>
          );
        return (
          <label key={key}>
            {nice(key)}
            <textarea
              aria-label={nice(key)}
              rows={
                [
                  "description",
                  "bio",
                  "answer",
                  "body",
                  "intro",
                  "successText",
                  "consentText",
                ].includes(key)
                  ? 4
                  : 2
              }
              maxLength={6000}
              value={String(value)}
              onChange={(e) => update(fieldPath, e.target.value)}
            />
          </label>
        );
      });
  const group = (
    title: string,
    object: Record<string, unknown>,
    path: Path,
    omit: string[] = [],
  ) => (
    <section className="cms-panel">
      <h3>{title}</h3>
      <div className="admin-fields">{fields(object, path, omit)}</div>
    </section>
  );
  const collection = (
    title: string,
    items: Item[],
    path: Path,
    create: () => Item,
    locked = false,
  ) => {
    const set = (next: Item[]) => update(path, next);
    const move = (index: number, delta: number) => {
      const next = [...items];
      [next[index], next[index + delta]] = [next[index + delta], next[index]];
      set(next);
    };
    return (
      <section className="cms-panel">
        <div className="cms-panel-heading">
          <h3>
            {title} <small>{items.length}</small>
          </h3>
          {!locked && (
            <button
              type="button"
              className="action-primary"
              disabled={items.length >= 100}
              onClick={() => {
                const item = create();
                set([...items, item]);
                setOpen(String(item.id));
                setQuery("");
                setTimeout(() => {
                  const element = document.getElementById(
                    `cms-item-${item.id}`,
                  );
                  element?.scrollIntoView({
                    block: "center",
                    behavior: "instant",
                  });
                  element
                    ?.querySelector<HTMLTextAreaElement>("textarea")
                    ?.focus({ preventScroll: true });
                }, 0);
              }}
            >
              <Plus size={16} />
              Add{" "}
              {title === "Doctors"
                ? "doctor"
                : title === "Services"
                  ? "service"
                  : title === "Photos"
                    ? "photo"
                    : title === "FAQs"
                      ? "question"
                      : "item"}
            </button>
          )}
        </div>
        {items.length > 5 && (
          <label className="cms-search">
            Find in {title.toLowerCase()}
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type a name or keyword"
            />
          </label>
        )}
        {items.length === 0 && (
          <p className="cms-empty">
            Nothing here yet. Add your first item when you are ready.
          </p>
        )}
        {items.map((item, index) => {
          const itemTitle = String(
            item.name ||
              item.question ||
              item.caption ||
              item.title ||
              item.label ||
              item.text ||
              `New ${title.toLowerCase().replace(/s$/, "")}`,
          );
          if (
            items.length > 5 &&
            query &&
            !itemTitle.toLowerCase().includes(query.toLowerCase())
          )
            return null;
          return (
            <article
              id={`cms-item-${item.id}`}
              className="cms-item"
              key={String(item.id)}
            >
              <div className="cms-item-heading">
                <div>
                  {item.imageUrl && <img src={String(item.imageUrl)} alt="" />}
                  <div>
                    <strong>{itemTitle}</strong>
                    {"visible" in item && (
                      <small>
                        {item.visible ? "Visible" : "Hidden from website"}
                      </small>
                    )}
                  </div>
                </div>
                <div className="cms-item-actions">
                  <button
                    type="button"
                    aria-label={`Move ${itemTitle} up`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${itemTitle} down`}
                    disabled={index === items.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown size={16} />
                  </button>
                  <button
                    type="button"
                    aria-expanded={open === item.id}
                    onClick={() =>
                      setOpen(open === item.id ? "" : String(item.id))
                    }
                  >
                    {open === item.id ? "Done" : "Edit"}
                  </button>
                  {!locked && (
                    <button
                      type="button"
                      className="cms-delete"
                      aria-label={`Delete ${itemTitle}`}
                      onClick={() => {
                        if (
                          confirm(
                            `Remove “${itemTitle}”? This will take effect when you publish. Existing appointment records will stay in the inbox.`,
                          )
                        )
                          set(items.filter((_, i) => i !== index));
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
              {open === item.id && (
                <div className="admin-fields cms-item-fields">
                  {fields(item, [...path, index])}
                </div>
              )}
            </article>
          );
        })}
      </section>
    );
  };
  const id = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
  const addService = () => ({
    id: id("service"),
    name: "New service",
    group: draft.categories[0]?.id || "",
    icon: "sparkles",
    description: "",
    visible: true,
    imageUrl: "",
    mode: "healthy",
  });
  const addDoctor = () => ({
    id: id("doctor"),
    name: "New doctor",
    role: "Dentist",
    qualifications: "",
    bio: "",
    visible: true,
    imageUrl: "",
    imageAlt: "",
  });
  const current = menus.find((m) => m[0] === tab)!;
  return (
    <div className="cms-workspace">
      <details className="cms-quickhelp">
        <summary>How to update your website</summary>
        <p>
          Choose a section, press Edit or Add, and change the text or photo.
          Preview your changes, then press Publish. Use Backups to restore an
          earlier version. Nothing changes on the public website until you
          publish.
        </p>
      </details>
      <div className="cms-savebar">
        <span className={dirty ? "cms-unsaved" : "cms-saved"}>
          {dirty ? (
            "Unpublished changes"
          ) : (
            <>
              <Check size={16} />
              All changes published
            </>
          )}
        </span>
        <div>
          <button
            type="button"
            className="action-text"
            disabled={busy || uploading}
            onClick={() => setPreview(true)}
          >
            <Eye size={17} />
            Preview
          </button>
          <button
            type="button"
            className="action-text"
            disabled={!dirty || busy}
            onClick={onDiscard}
          >
            Discard changes
          </button>
          <button
            type="button"
            className="action-primary"
            disabled={busy || uploading || !dirty}
            onClick={onPublish}
          >
            {busy ? "Publishing…" : "Publish changes"}
          </button>
        </div>
      </div>
      <div className="cms-layout">
        <label className="cms-mobile-menu">
          Choose a section
          <select
            aria-label="Choose a section"
            value={tab}
            onChange={(e) => {
              setTab(e.target.value);
              setOpen("");
              setQuery("");
              setMessage("");
            }}
          >
            {menus.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <nav className="cms-menu" aria-label="Content sections">
          {menus.map(([key, label]) => (
            <button
              type="button"
              key={key}
              aria-current={tab === key ? "page" : undefined}
              onClick={() => {
                setTab(key);
                setOpen("");
                setQuery("");
                setMessage("");
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="cms-content">
          <header>
            <h2>{current[1]}</h2>
            <p>{current[2]}. Changes go live only when you press Publish.</p>
          </header>
          {message && (
            <p className="cms-message" role="status">
              {message}
            </p>
          )}
          <fieldset disabled={busy || uploading}>
            {tab === "clinic" &&
              group(
                "Clinic information",
                draft.clinic,
                ["clinic"],
                ["logoUrl", "brandTitle", "brandSubtitle"],
              )}
            {tab === "home" && (
              <>
                {group("Welcome section", draft.copy.hero, ["copy", "hero"])}
                {collection(
                  "Care highlights",
                  draft.carePoints,
                  ["carePoints"],
                  () => ({ id: id("point"), text: "New highlight" }),
                )}
                {collection(
                  "Page sections",
                  draft.sections,
                  ["sections"],
                  () => ({}),
                  true,
                )}
                <p className="admin-help">
                  Use arrows to change the page order. Hide a section without
                  deleting its content. The welcome and contact sections always
                  remain available.
                </p>
                {group("Your visit heading", draft.copy.journey, [
                  "copy",
                  "journey",
                ])}
                {collection(
                  "Visit steps",
                  draft.journeySteps,
                  ["journeySteps"],
                  () => ({ id: id("step"), title: "New step", text: "" }),
                )}
              </>
            )}
            {tab === "services" && (
              <>
                {collection(
                  "Services",
                  draft.services,
                  ["services"],
                  addService,
                )}
                {group("Services heading", draft.copy.services, [
                  "copy",
                  "services",
                ])}
                {collection(
                  "Categories",
                  draft.categories,
                  ["categories"],
                  () => ({
                    id: id("category"),
                    label: "New category",
                    note: "",
                  }),
                )}
                <p className="admin-help">
                  Move a service into another category before deleting its
                  category. Empty categories do not appear on the website.
                </p>
              </>
            )}
            {tab === "doctors" && (
              <>
                {collection("Doctors", draft.dentists, ["dentists"], addDoctor)}
                {group("Team heading", draft.copy.team, ["copy", "team"])}
              </>
            )}
            {tab === "photos" && (
              <>
                {collection(
                  "Photos",
                  draft.gallery.images,
                  ["gallery", "images"],
                  () => ({
                    id: id("photo"),
                    caption: "New clinic photo",
                    imageUrl: "",
                    alt: "",
                    visible: true,
                  }),
                )}
                {group("Gallery heading", draft.copy.gallery, [
                  "copy",
                  "gallery",
                ])}
                {group("Gallery description", draft.gallery, ["gallery"])}
                <p className="admin-help">
                  Choose real clinic photos you have permission to publish.
                  Photo descriptions help visitors who use screen readers.
                </p>
              </>
            )}
            {tab === "faqs" && (
              <>
                {collection("FAQs", draft.faqs, ["faqs"], () => ({
                  id: id("faq"),
                  question: "New question",
                  answer: "",
                  visible: true,
                }))}
                {group("FAQ heading", draft.copy.faqs, ["copy", "faqs"])}
              </>
            )}
            {tab === "booking" && (
              <>
                {group("Contact section", draft.copy.contact, [
                  "copy",
                  "contact",
                ])}
                {group("Appointment form", draft.copy.booking, [
                  "copy",
                  "booking",
                ])}
                <p className="admin-help">
                  These controls change the wording. Required fields, consent
                  checks and appointment confirmation rules remain active.
                </p>
              </>
            )}
            {tab === "navigation" && (
              <>
                {group("Header and navigation", draft.copy.navigation, [
                  "copy",
                  "navigation",
                ])}
                {group("Footer", draft.copy.footer, ["copy", "footer"])}
                {collection(
                  "Social links",
                  draft.socialLinks,
                  ["socialLinks"],
                  () => ({ id: id("link"), label: "New link", url: "" }),
                )}
                <p className="admin-help">
                  Menu section names and visibility can be changed under Home
                  page → Page sections.
                </p>
              </>
            )}
            {tab === "privacy" && (
              <>
                {group("Privacy page", draft.privacy, ["privacy"])}
                {collection(
                  "Privacy sections",
                  draft.privacy.sections,
                  ["privacy", "sections"],
                  () => ({ id: id("privacy"), title: "New section", body: "" }),
                )}
                <p className="admin-help">
                  Use {"{clinicName}"} and {"{privacyRetention}"} to insert the
                  clinic details automatically.
                </p>
              </>
            )}
            {tab === "design" && (
              <>
                {group(
                  "Logo and name",
                  {
                    brandTitle: draft.clinic.brandTitle,
                    brandSubtitle: draft.clinic.brandSubtitle,
                    logoUrl: draft.clinic.logoUrl,
                  },
                  ["clinic"],
                )}
                {group("Colours and illustrations", draft.appearance, [
                  "appearance",
                ])}
                {group("Search and sharing", draft.seo, ["seo"])}
              </>
            )}
            {tab === "backups" && (
              <>
                <section className="cms-panel">
                  <h3>Keep a copy</h3>
                  <p>
                    Download all website content before making a large change.
                    Appointment records and passwords are not included.
                  </p>
                  <button
                    type="button"
                    className="action-primary"
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(draft, null, 2)], {
                        type: "application/json",
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `clinic-content-${new Date().toISOString().slice(0, 10)}.json`;
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }}
                  >
                    Download content
                  </button>
                  <label className="cms-upload">
                    Import content file
                    <input
                      type="file"
                      accept="application/json,.json"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          if (file.size > 2000000)
                            throw new Error(
                              "Choose a content backup smaller than 2 MB.",
                            );
                          const result = await api("content/validate", "POST", {
                            content: JSON.parse(await file.text()),
                          });
                          if (
                            dirty &&
                            !confirm(
                              "Replace your unpublished changes with this backup?",
                            )
                          )
                            return;
                          setDraft(result.content);
                          setMessage(
                            "Backup loaded as a draft. Preview it before publishing.",
                          );
                        } catch (err) {
                          setMessage((err as Error).message);
                        }
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <p className="admin-help">
                    Image files stay on the clinic server; this file contains
                    their references. Full server backups are still needed when
                    moving hosting.
                  </p>
                </section>
                <section className="cms-panel">
                  <h3>Earlier published versions</h3>
                  <p>
                    The last 15 versions are saved automatically. Restoring
                    loads a draft first.
                  </p>
                  {revisions.length === 0 && (
                    <p>
                      No earlier versions yet. Your first publish will create a
                      backup.
                    </p>
                  )}
                  {revisions.map((r) => (
                    <div className="cms-revision" key={r.version}>
                      <span>
                        Version {r.version} ·{" "}
                        {new Date(r.savedAt).toLocaleString()}
                      </span>
                      <button
                        type="button"
                        className="action-text"
                        onClick={() => {
                          if (
                            !dirty ||
                            confirm(
                              "Replace your unpublished changes with this version?",
                            )
                          )
                            onRestore(r.version);
                        }}
                      >
                        Restore as draft
                      </button>
                    </div>
                  ))}
                </section>
              </>
            )}
          </fieldset>
        </div>
      </div>
      {preview && (
        <div
          ref={previewPanel}
          className="cms-preview"
          role="dialog"
          aria-modal="true"
          aria-label="Website draft preview"
        >
          <div>
            <strong>Preview your changes</strong>
            <span>Booking submissions are disabled in preview.</span>
            <button type="button" autoFocus onClick={() => setPreview(false)}>
              <X size={20} />
              Close preview
            </button>
          </div>
          <iframe ref={frame} src="/?preview=1" title="Website draft preview" />
        </div>
      )}
    </div>
  );
}
