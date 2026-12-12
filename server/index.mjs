import { renderPage, sitemap, robots } from "./render-page.mjs";
import { normalizeContent, validateContent, validImage } from "./content.mjs";
import { createServer } from "node:http";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  existsSync,
  statSync,
} from "node:fs";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const defaults = JSON.parse(
  readFileSync(resolve(root, "shared/content.json"), "utf8"),
);
let passwordHash = process.env.ADMIN_PASSWORD_HASH || "";
// Web3Forms public form keys belong in browser submissions. Never expose a
// private API token here: the server-to-server API is a separate integration.
const candidateEmailKey =
  process.env.WEB3FORMS_KEY || process.env.VITE_WEB3FORMS_KEY || "";
const environmentEmailKey =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
    candidateEmailKey,
  )
    ? candidateEmailKey
    : "";
const origin = process.env.SITE_ORIGIN || "http://localhost:8080";
const allowedOrigins = new Set([
  origin,
  ...(process.env.DEV_ORIGINS || "").split(",").filter(Boolean),
]);
const dataDir = resolve(process.env.DATA_DIR || resolve(root, ".clinic-data"));
const dataFile = resolve(dataDir, "clinic.json");
const mediaDir = resolve(dataDir, "media");
const staticDir = resolve(process.env.STATIC_DIR || resolve(root, "dist"));
let renderer;
try {
  renderer = (
    await import(
      new URL("../node_modules/.prerender/entry-server.js", import.meta.url)
    )
  ).render;
} catch {
  /* build-time HTML remains available */
}
const sessions = new Map(),
  limits = new Map();
const hash = (value) => createHash("sha256").update(value).digest("hex");
const scryptAsync = promisify(scrypt);
mkdirSync(dataDir, { recursive: true, mode: 0o700 });
let db = existsSync(dataFile)
  ? JSON.parse(readFileSync(dataFile, "utf8"))
  : { version: 1, content: defaults, requests: [], counts: {} };
db.content = normalizeContent(db.content);
db.revisions ||= [];
passwordHash = db.adminPasswordHash || passwordHash;
const configured = /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(passwordHash);
const currentEmailKey = () => db.settings?.web3formsKey ?? environmentEmailKey;
let saved = JSON.stringify(db);
function persist() {
  const temp = `${dataFile}.tmp`;
  const value = JSON.stringify(db);
  try {
    writeFileSync(temp, value, { mode: 0o600 });
    renameSync(temp, dataFile);
    saved = value;
  } catch (error) {
    db = JSON.parse(saved);
    throw error;
  }
}
function rate(req, key, count, minutes) {
  const ip =
    process.env.TRUST_PROXY === "1"
      ? req.headers["x-real-ip"] || req.socket.remoteAddress
      : req.socket.remoteAddress;
  const now = Date.now();
  const id = `${key}:${ip}`;
  let entry = limits.get(id);
  if (!entry || entry.until < now)
    entry = { count: 0, until: now + minutes * 60000 };
  entry.count++;
  limits.set(id, entry);
  return entry.count <= count;
}
const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [k, v] of sessions) if (v.expires < now) sessions.delete(k);
  for (const [k, v] of limits) if (v.until < now) limits.delete(k);
}, 60000).unref();
function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}
async function body(req, max = 65536) {
  let bytes = 0;
  const chunks = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > max) fail(413, "Request too large.");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    fail(400, "Invalid JSON.");
  }
}
function session(req) {
  const token = (req.headers.cookie || "")
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("clinic_session="))
    ?.slice(15);
  const entry = token && sessions.get(hash(token));
  if (!entry || entry.expires < Date.now()) fail(401, "Sign in to continue.");
  return token;
}
function json(res, status, value) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(value));
}
function safeText(value, max = 1000) {
  return (
    typeof value === "string" &&
    value.length <= max &&
    ![...value].some(
      (c) => c.charCodeAt(0) < 32 && !["\n", "\r", "\t"].includes(c),
    )
  );
}
function validateRequest(value) {
  if (!value || typeof value !== "object") fail(400, "Invalid request.");
  if (!safeText(value.botcheck || "", 200) || value.botcheck)
    fail(400, "Request could not be accepted.");
  if (
    !safeText(value.name, 100) ||
    value.name.trim().length < 2 ||
    !safeText(value.phone, 25)
  )
    fail(400, "Check your name and phone number.");
  const phone = value.phone
    .replace(/[\s\-().]/g, "")
    .replace(/^\+/, "")
    .replace(/^0092/, "92")
    .replace(/^92/, "0");
  if (!/^0\d{9,10}$/.test(phone)) fail(400, "Enter a valid phone number.");
  if (
    !db.content.services.some((s) => s.visible && s.name === value.service) &&
    value.service !== "Not sure yet"
  )
    fail(400, "Choose a treatment.");
  if (
    value.dentist &&
    !db.content.dentists.some((d) => d.visible && d.name === value.dentist)
  )
    fail(400, "Choose a dentist from the list.");
  if (
    !safeText(value.message || "", 1000) ||
    !safeText(value.preferredTime || "", 100) ||
    value.consent !== true
  )
    fail(400, "Check your note and contact consent.");
  if (value.preferredDate) {
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Karachi",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value.preferredDate) ||
      value.preferredDate < today ||
      !Number.isFinite(Date.parse(`${value.preferredDate}T00:00:00Z`)) ||
      new Date(`${value.preferredDate}T00:00:00Z`)
        .toISOString()
        .slice(0, 10) !== value.preferredDate
    )
      fail(400, "Choose a valid future date.");
  }
  if (
    typeof value.requestId !== "string" ||
    !/^[a-f0-9-]{36}$/.test(value.requestId)
  )
    fail(400, "Invalid request identifier.");
  return {
    name: value.name.trim(),
    phone: value.phone.trim(),
    service: value.service,
    dentist: value.dentist || "",
    preferredDate: value.preferredDate || "",
    preferredTime: value.preferredTime || "",
    message: value.message || "",
    consent: true,
  };
}
function appointmentReceipt(request) {
  const emailKey = currentEmailKey();
  return {
    success: true,
    reference: request.reference,
    ...(request.notificationToken && emailKey
      ? {
          email: {
            key: emailKey,
            token: request.notificationToken,
            required: request.notification === "awaiting browser",
          },
        }
      : {}),
  };
}
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
  ".txt": "text/plain",
};
const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://api.web3forms.com; form-action 'self'; frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
  );
  try {
    const url = new URL(req.url, origin);
    const path = url.pathname;
    const method = req.method;
    if (path === "/healthz") {
      res.writeHead(200);
      return res.end("ok");
    }
    if (
      ["/sitemap.xml", "/robots.txt"].includes(path) &&
      ["GET", "HEAD"].includes(method)
    ) {
      res.writeHead(200, {
        "Content-Type":
          path === "/sitemap.xml"
            ? "application/xml; charset=utf-8"
            : "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
      });
      return res.end(
        method === "HEAD"
          ? undefined
          : path === "/sitemap.xml"
            ? sitemap(db.content)
            : robots(db.content),
      );
    }
    if (url.searchParams.get("preview") === "1")
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
    if (path.startsWith("/api/")) {
      if (!["GET", "HEAD"].includes(method)) {
        if (!allowedOrigins.has(req.headers.origin))
          fail(403, "This request must come from the clinic website.");
        if (!(req.headers["content-type"] || "").startsWith("application/json"))
          fail(415, "Use JSON.");
      }
      if (path === "/api/status" && method === "GET")
        return json(res, 200, {
          appointmentsEnabled: configured,
          adminConfigured: configured,
          analyticsEnabled: process.env.ANALYTICS_ENABLED !== "false",
        });
      if (path === "/api/content" && method === "GET")
        return json(res, 200, db.content);
      if (path === "/api/events" && method === "POST") {
        if (process.env.ANALYTICS_ENABLED === "false")
          return json(res, 200, { success: true });
        if (!rate(req, "events", 90, 1)) fail(429, "Too many events.");
        const input = await body(req, 1024);
        const allowed = [
          "call",
          "whatsapp",
          "directions",
          "appointment_start",
          "appointment_sent",
          "treatment_select",
        ];
        if (!allowed.includes(input.event)) fail(400, "Unknown event.");
        const day = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Karachi",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date());
        db.counts ||= {};
        db.counts[day] ||= {};
        db.counts[day][input.event] = (db.counts[day][input.event] || 0) + 1;
        const days = Object.keys(db.counts).sort();
        for (const old of days.slice(0, -90)) delete db.counts[old];
        persist();
        return json(res, 200, { success: true });
      }
      if (path === "/api/admin/login" && method === "POST") {
        if (!configured)
          fail(
            503,
            "The staff workspace is not configured. Set an administrator password on the server.",
          );
        if (!rate(req, "login", 8, 15))
          fail(429, "Too many sign-in attempts. Try again in 15 minutes.");
        const input = await body(req, 2048);
        if (!safeText(input.password, 256)) fail(400, "Invalid password.");
        const [salt, digest] = passwordHash.split(":");
        const computed = await scryptAsync(input.password, salt, 64);
        if (!timingSafeEqual(Buffer.from(digest, "hex"), computed))
          fail(401, "Incorrect password.");
        const token = randomBytes(32).toString("hex");
        sessions.set(hash(token), { expires: Date.now() + 8 * 60 * 60000 });
        res.setHeader(
          "Set-Cookie",
          `clinic_session=${token}; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=28800${origin.startsWith("https:") ? "; Secure" : ""}`,
        );
        return json(res, 200, { success: true });
      }
      if (path.startsWith("/api/admin/")) {
        const token = session(req);
        if (path === "/api/admin/logout" && method === "POST") {
          sessions.delete(hash(token));
          res.setHeader(
            "Set-Cookie",
            "clinic_session=; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=0",
          );
          return json(res, 200, { success: true });
        }
        if (path === "/api/admin/settings" && method === "GET")
          return json(res, 200, { web3formsKey: currentEmailKey() });
        if (path === "/api/admin/settings" && method === "PUT") {
          const input = await body(req, 2048);
          if (
            typeof input.web3formsKey !== "string" ||
            (input.web3formsKey !== "" &&
              !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
                input.web3formsKey,
              ))
          )
            fail(
              400,
              "Paste a public Web3Forms form access key, or leave it empty to disable email alerts.",
            );
          db.settings = { web3formsKey: input.web3formsKey };
          persist();
          return json(res, 200, { success: true });
        }
        if (path === "/api/admin/password" && method === "PUT") {
          if (!rate(req, "password", 5, 15))
            fail(429, "Too many attempts. Try again in 15 minutes.");
          const input = await body(req, 2048);
          if (
            !safeText(input.currentPassword, 256) ||
            !safeText(input.newPassword, 256) ||
            input.newPassword.length < 12
          )
            fail(400, "Use a new password with at least 12 characters.");
          const [salt, digest] = passwordHash.split(":");
          const check = await scryptAsync(input.currentPassword, salt, 64);
          if (!timingSafeEqual(Buffer.from(digest, "hex"), check))
            fail(400, "The current password is incorrect.");
          const nextSalt = randomBytes(16).toString("hex");
          const nextHash = `${nextSalt}:${(await scryptAsync(input.newPassword, nextSalt, 64)).toString("hex")}`;
          db.adminPasswordHash = nextHash;
          persist();
          passwordHash = nextHash;
          const active = sessions.get(hash(token));
          sessions.clear();
          sessions.set(hash(token), active);
          return json(res, 200, { success: true });
        }
        if (path === "/api/admin/state" && method === "GET")
          return json(res, 200, {
            version: db.version,
            content: db.content,
            counts: db.counts,
            revisions: db.revisions.map(({ version, savedAt }) => ({
              version,
              savedAt,
            })),
            requests: db.requests.map(
              ({ fingerprint: _fingerprint, requestId: _requestId, ...r }) => r,
            ),
          });
        if (path === "/api/admin/content/validate" && method === "POST") {
          const input = await body(req, 2000000);
          if (!input.content?.clinic || !Array.isArray(input.content.services))
            fail(400, "Choose a clinic content backup file.");
          return json(res, 200, {
            content: validateContent(normalizeContent(input.content)),
          });
        }
        if (path === "/api/admin/content" && method === "PUT") {
          const input = await body(req, 2000000);
          if (input.version !== db.version)
            fail(
              409,
              "Content changed in another session. Reload before editing.",
            );
          const content = validateContent(input.content);
          db.revisions.unshift({
            version: db.version,
            savedAt: new Date().toISOString(),
            content: structuredClone(db.content),
          });
          db.revisions = db.revisions.slice(0, 15);
          for (const previous of db.content.dentists) {
            const updated = content.dentists.find((d) => d.id === previous.id);
            if (updated && updated.name !== previous.name) {
              for (const request of db.requests)
                if (request.assignedDentist === previous.name)
                  request.assignedDentist = updated.name;
            }
          }
          db.content = content;
          db.version++;
          persist();
          return json(res, 200, {
            version: db.version,
            content,
            revisions: db.revisions.map(({ version, savedAt }) => ({
              version,
              savedAt,
            })),
          });
        }
        const revisionMatch = path.match(/^\/api\/admin\/revisions\/(\d+)$/);
        if (revisionMatch && method === "GET") {
          const revision = db.revisions.find(
            (r) => r.version === Number(revisionMatch[1]),
          );
          if (!revision) fail(404, "This backup is no longer available.");
          return json(res, 200, {
            content: normalizeContent(revision.content),
          });
        }
        if (path === "/api/admin/media" && method === "POST") {
          const input = await body(req, 4500000);
          if (
            typeof input.data !== "string" ||
            !/^[A-Za-z0-9+/=]+$/.test(input.data)
          )
            fail(400, "Choose a PNG, JPEG or WebP photograph.");
          const buffer = Buffer.from(input.data, "base64");
          if (buffer.length > 3 * 1024 * 1024 || buffer.length < 16)
            fail(400, "Photographs must be smaller than 3 MB.");
          const extension = buffer
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
            ? "png"
            : buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255
              ? "jpg"
              : buffer.toString("ascii", 0, 4) === "RIFF" &&
                  buffer.toString("ascii", 8, 12) === "WEBP"
                ? "webp"
                : null;
          if (!extension)
            fail(400, "Only PNG, JPEG and WebP images are supported.");
          mkdirSync(mediaDir, { recursive: true, mode: 0o700 });
          const name = `${randomBytes(12).toString("hex")}.${extension}`;
          writeFileSync(resolve(mediaDir, name), buffer, { mode: 0o600 });
          return json(res, 201, { url: `/media/${name}` });
        }
        const requestMatch = path.match(
          /^\/api\/admin\/requests\/([A-Z0-9-]+)$/,
        );
        if (requestMatch) {
          const item = db.requests.find((r) => r.reference === requestMatch[1]);
          if (!item) fail(404, "Request not found.");
          if (method === "DELETE") {
            db.requests = db.requests.filter((r) => r !== item);
            persist();
            return json(res, 200, { success: true });
          }
          if (method === "PATCH") {
            const input = await body(req, 4096);
            if (
              !["new", "contacted", "confirmed", "cancelled"].includes(
                input.status,
              ) ||
              !safeText(input.staffNote || "", 1000)
            )
              fail(400, "Invalid update.");
            if (input.status === "confirmed") {
              if (
                !input.appointmentAt ||
                !Number.isFinite(Date.parse(input.appointmentAt)) ||
                (!db.content.dentists.some(
                  (d) => d.name === input.assignedDentist,
                ) &&
                  !(
                    item.status === "confirmed" &&
                    item.assignedDentist === input.assignedDentist &&
                    item.appointmentAt === input.appointmentAt
                  ))
              )
                fail(
                  400,
                  "Choose a dentist and an agreed appointment time before confirming.",
                );
              if (
                !Number.isInteger(input.durationMinutes) ||
                input.durationMinutes < 15 ||
                input.durationMinutes > 240
              )
                fail(400, "Choose a duration between 15 and 240 minutes.");
              const start = Date.parse(input.appointmentAt),
                end = start + input.durationMinutes * 60000;
              if (
                db.requests.some(
                  (r) =>
                    r !== item &&
                    r.status === "confirmed" &&
                    r.assignedDentist === input.assignedDentist &&
                    start <
                      Date.parse(r.appointmentAt) +
                        (r.durationMinutes || 30) * 60000 &&
                    end > Date.parse(r.appointmentAt),
                )
              )
                fail(
                  409,
                  "This appointment overlaps another booking for this dentist. Agree another time.",
                );
            }
            Object.assign(item, {
              status: input.status,
              staffNote: input.staffNote || "",
              durationMinutes: input.durationMinutes || 30,
              appointmentAt:
                input.status === "confirmed" ? input.appointmentAt : "",
              assignedDentist:
                input.status === "confirmed" ? input.assignedDentist : "",
              updatedAt: new Date().toISOString(),
            });
            persist();
            return json(res, 200, { success: true });
          }
        }
        fail(404, "Unknown staff action.");
      }
      if (path === "/api/appointments/notification" && method === "POST") {
        if (!rate(req, "notification", 16, 10)) fail(429, "Too many requests.");
        const input = await body(req, 1024);
        const request = db.requests.find(
          (r) => r.reference === input.reference,
        );
        if (
          !request?.notificationToken ||
          input.token !== request.notificationToken
        )
          fail(404, "Unknown notification.");
        if (!["accepted", "failed", "unknown"].includes(input.outcome))
          fail(400, "Invalid notification outcome.");
        // A browser report is useful to staff, but is not a delivery receipt.
        // Terminal results cannot be overwritten by a delayed/replayed report.
        if (request.notification === "awaiting browser") {
          request.notification = `${input.outcome} (browser reported)`;
          request.updatedAt = new Date().toISOString();
          persist();
        }
        return json(res, 200, { success: true });
      }
      if (path === "/api/appointments" && method === "POST") {
        if (!configured)
          fail(
            503,
            "Online requests are unavailable. Please contact the clinic.",
          );
        if (!rate(req, "appointment", 8, 10))
          fail(429, "Too many requests. Please call the clinic.");
        const input = await body(req, 8192);
        const value = validateRequest(input);
        const fingerprint = hash(JSON.stringify(value));
        const previous = db.requests.find(
          (r) => r.requestId === input.requestId,
        );
        if (previous) {
          if (previous.fingerprint !== fingerprint)
            fail(409, "This request identifier has already been used.");
          return json(res, 200, appointmentReceipt(previous));
        }
        const emailKey = currentEmailKey();
        const request = {
          ...value,
          requestId: input.requestId,
          fingerprint,
          reference: `JD-${randomBytes(5).toString("hex").toUpperCase()}`,
          createdAt: new Date().toISOString(),
          status: "new",
          staffNote: "",
          appointmentAt: "",
          assignedDentist: "",
          notification: emailKey ? "awaiting browser" : "not configured",
          ...(emailKey
            ? { notificationToken: randomBytes(32).toString("hex") }
            : {}),
        };
        db.requests.unshift(request);
        persist();
        json(res, 201, appointmentReceipt(request));
        return;
      }
      fail(404, "Not found.");
    }
    if (!["GET", "HEAD"].includes(method)) fail(405, "Method not allowed.");
    if (path.startsWith("/media/")) {
      if (!validImage(path)) fail(404, "Not found.");
      const file = resolve(mediaDir, path.slice(7));
      if (!existsSync(file)) fail(404, "Not found.");
      res.writeHead(200, {
        "Content-Type": mime[extname(file)],
        "Cache-Control": "public, max-age=86400",
      });
      res.end(method === "HEAD" ? undefined : readFileSync(file));
      return;
    }
    if (path === "/template.html") fail(404, "Not found.");
    if (
      ["/", "/privacy", "/privacy/", "/admin", "/admin/"].includes(path) &&
      renderer &&
      existsSync(resolve(staticDir, "template.html"))
    ) {
      const page = path.startsWith("/admin")
        ? "admin"
        : path.startsWith("/privacy")
          ? "privacy"
          : "home";
      const template = readFileSync(
        resolve(staticDir, "template.html"),
        "utf8",
      );
      const html = renderPage(
        template,
        db.content,
        renderer(db.content, page),
        page,
      );
      if (page !== "home") res.setHeader("X-Robots-Tag", "noindex, follow");
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
      });
      res.end(method === "HEAD" ? undefined : html);
      return;
    }
    let file = resolve(staticDir, `.${decodeURIComponent(path)}`);
    if (file !== staticDir && !file.startsWith(`${staticDir}${sep}`))
      fail(404, "Not found.");
    if (["/", "/admin", "/admin/", "/privacy", "/privacy/"].includes(path))
      file = resolve(
        staticDir,
        path.startsWith("/privacy")
          ? "privacy/index.html"
          : path.startsWith("/admin")
            ? "admin/index.html"
            : "index.html",
      );
    if (!existsSync(file) || !statSync(file).isFile()) fail(404, "Not found.");
    if (path.startsWith("/admin"))
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
    const isHtml = extname(file) === ".html";
    res.writeHead(200, {
      "Content-Type": mime[extname(file)] || "application/octet-stream",
      "Cache-Control": isHtml
        ? "no-cache"
        : path.startsWith("/assets/")
          ? "public, max-age=31536000, immutable"
          : "public, max-age=3600",
    });
    res.end(method === "HEAD" ? undefined : readFileSync(file));
  } catch (error) {
    if (!res.headersSent)
      json(res, error.status || 500, {
        success: false,
        message: error.status
          ? error.message
          : "The server could not complete the request.",
      });
    else res.end();
  }
});
server.listen(
  Number(process.env.PORT || 8080),
  process.env.HOST || "127.0.0.1",
  () =>
    console.log(
      `Clinic server ready on port ${server.address().port}; staff workspace ${configured ? "enabled" : "disabled"}`,
    ),
);
function stop() {
  clearInterval(cleanup);
  server.close(() => process.exit(0));
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
