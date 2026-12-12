import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, scryptSync, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dataDir = mkdtempSync(join(tmpdir(), "jaskani-test-"));
const password = randomBytes(24).toString("hex"),
  salt = randomBytes(16).toString("hex");
const adminHash = `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
let child, base, cookie, reference;
const draft = () => ({
  name: "QA Patient",
  phone: "03001234567",
  service: "Dental Consultation",
  dentist: "",
  preferredDate: "",
  preferredTime: "",
  message: "",
  consent: true,
  botcheck: "",
  requestId: randomUUID(),
});
async function start() {
  child = spawn(process.execPath, ["server/index.mjs"], {
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: "0",
      SITE_ORIGIN: "http://clinic.test",
      DATA_DIR: dataDir,
      ADMIN_PASSWORD_HASH: adminHash,
      WEB3FORMS_KEY: "00000000-0000-4000-8000-000000000001",
      VITE_WEB3FORMS_KEY: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  base = await new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(
      () => reject(new Error("Server startup timed out")),
      10000,
    );
    child.stdout.on("data", (chunk) => {
      output += chunk;
      const match = output.match(/port (\d+)/);
      if (match) {
        clearTimeout(timer);
        resolve(`http://127.0.0.1:${match[1]}`);
      }
    });
    child.once("error", reject);
    child.stderr.on("data", (chunk) => {
      clearTimeout(timer);
      reject(new Error(String(chunk)));
    });
  });
}
async function request(
  path,
  method = "GET",
  data,
  authenticated = false,
  origin = "http://clinic.test",
) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(data ? { "Content-Type": "application/json", Origin: origin } : {}),
      ...(authenticated ? { Cookie: cookie } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await response.json().catch(() => null);
  return { response, result };
}
async function login() {
  const { response } = await request("/api/admin/login", "POST", { password });
  assert.equal(response.status, 200);
  cookie = response.headers.get("set-cookie").split(";")[0];
  assert.match(response.headers.get("set-cookie"), /HttpOnly/);
  assert.match(response.headers.get("set-cookie"), /SameSite=Strict/);
}
before(start);
after(async () => {
  if (child && !child.killed) {
    child.kill();
    await new Promise((resolve) => child.once("exit", resolve));
  }
  rmSync(dataDir, { recursive: true, force: true });
});
test("public configuration is available without exposing patient records", async () => {
  const { result } = await request("/api/status");
  assert.equal(result.appointmentsEnabled, true);
  const content = await request("/api/content");
  assert.equal(
    content.result.clinic.mapsUrl,
    "https://maps.app.goo.gl/6Mppky9PFgNH1QDF7",
  );
  assert.equal((await request("/api/admin/state")).response.status, 401);
  assert.equal((await fetch(`${base}/clinic.json`)).status, 404);
});
test("cross-origin writes and incorrect passwords are rejected", async () => {
  assert.equal(
    (
      await request(
        "/api/admin/login",
        "POST",
        { password },
        false,
        "https://other.example",
      )
    ).response.status,
    403,
  );
  assert.equal(
    (await request("/api/admin/login", "POST", { password: "wrong" })).response
      .status,
    401,
  );
  await login();
});
test("server validates fields, consent, treatment and honeypot", async () => {
  for (const patch of [
    { consent: false },
    { phone: "invalid" },
    { botcheck: "spam" },
    { service: "Invented service" },
    { preferredDate: "2020-01-01" },
  ]) {
    assert.equal(
      (await request("/api/appointments", "POST", { ...draft(), ...patch }))
        .response.status,
      400,
    );
  }
});
test("accepted requests are durable and retries are idempotent", async () => {
  const payload = draft();
  const first = await request("/api/appointments", "POST", payload);
  assert.equal(first.response.status, 201);
  reference = first.result.reference;
  assert.equal(
    (
      await request("/api/appointments", "POST", {
        ...payload,
        name: "Another person",
      })
    ).response.status,
    409,
  );
  const stored = JSON.parse(readFileSync(join(dataDir, "clinic.json"), "utf8"));
  assert.equal(stored.requests.length, 1);
  assert.equal(stored.requests[0].notification, "awaiting browser");
  assert.equal(first.result.email.required, true);
  assert.equal(
    (
      await request("/api/appointments/notification", "POST", {
        reference,
        token: "incorrect",
        outcome: "accepted",
      })
    ).response.status,
    404,
  );
  assert.equal(
    (
      await request("/api/appointments/notification", "POST", {
        reference,
        token: first.result.email.token,
        outcome: "delivered",
      })
    ).response.status,
    400,
  );
  assert.equal(
    (
      await request("/api/appointments/notification", "POST", {
        reference,
        token: first.result.email.token,
        outcome: "accepted",
      })
    ).response.status,
    200,
  );
  const replay = await request("/api/appointments", "POST", payload);
  assert.equal(replay.response.status, 200);
  assert.equal(replay.result.reference, reference);
  assert.equal(replay.result.email.token, first.result.email.token);
  assert.equal(replay.result.email.required, false);
  await request("/api/appointments/notification", "POST", {
    reference,
    token: first.result.email.token,
    outcome: "failed",
  });
  const updated = JSON.parse(
    readFileSync(join(dataDir, "clinic.json"), "utf8"),
  );
  assert.equal(updated.requests[0].notification, "accepted (browser reported)");
});
test("staff must agree a clinician and time before confirming", async () => {
  const result = await request(
    `/api/admin/requests/${reference}`,
    "PATCH",
    { status: "confirmed", staffNote: "" },
    true,
  );
  assert.equal(result.response.status, 400);
  const good = await request(
    `/api/admin/requests/${reference}`,
    "PATCH",
    {
      status: "confirmed",
      appointmentAt: "2030-06-01T10:00:00+05:00",
      assignedDentist: "Dr Farman",
      durationMinutes: 60,
      staffNote: "Agreed in test only.",
    },
    true,
  );
  assert.equal(good.response.status, 200);
});
test("staff content edits validate links and prevent lost updates", async () => {
  const { result: state } = await request(
    "/api/admin/state",
    "GET",
    undefined,
    true,
  );
  const bad = structuredClone(state.content);
  bad.clinic.mapsUrl = "javascript:alert(1)";
  assert.equal(
    (
      await request(
        "/api/admin/content",
        "PUT",
        { version: state.version, content: bad },
        true,
      )
    ).response.status,
    400,
  );
  const content = structuredClone(state.content);
  content.clinic.holidayNotice = "Test holiday notice";
  assert.equal(
    (
      await request(
        "/api/admin/content",
        "PUT",
        { version: state.version, content },
        true,
      )
    ).response.status,
    200,
  );
  assert.equal(
    (
      await request(
        "/api/admin/content",
        "PUT",
        { version: state.version, content },
        true,
      )
    ).response.status,
    409,
  );
  assert.equal(
    (await request("/api/content")).result.clinic.holidayNotice,
    "Test holiday notice",
  );
});
test("uploads accept raster photographs and reject active content", async () => {
  assert.equal(
    (
      await request(
        "/api/admin/media",
        "POST",
        {
          data: Buffer.from('<svg onload="alert(1)"></svg>').toString("base64"),
        },
        true,
      )
    ).response.status,
    400,
  );
  const bytes = readFileSync("src/assets/images/treatment-room-700.webp");
  const uploaded = await request(
    "/api/admin/media",
    "POST",
    { data: bytes.toString("base64") },
    true,
  );
  assert.equal(uploaded.response.status, 201);
  const response = await fetch(`${base}${uploaded.result.url}`);
  assert.equal(response.headers.get("content-type"), "image/webp");
  assert.equal((await response.arrayBuffer()).byteLength, bytes.length);
});
test("state survives restart and overlapping confirmed appointments are blocked", async () => {
  child.kill();
  await new Promise((resolve) => child.once("exit", resolve));
  await start();
  await login();
  assert.equal(
    (await request("/api/content")).result.clinic.holidayNotice,
    "Test holiday notice",
  );
  const next = await request("/api/appointments", "POST", draft());
  assert.equal(next.response.status, 201);
  const update = {
    status: "confirmed",
    appointmentAt: "2030-06-01T10:30:00+05:00",
    assignedDentist: "Dr Farman",
    durationMinutes: 30,
    staffNote: "",
  };
  assert.equal(
    (
      await request(
        `/api/admin/requests/${next.result.reference}`,
        "PATCH",
        update,
        true,
      )
    ).response.status,
    409,
  );
  assert.equal(
    (
      await request(
        `/api/admin/requests/${next.result.reference}`,
        "PATCH",
        { ...update, assignedDentist: "Dr Adnan" },
        true,
      )
    ).response.status,
    200,
  );
});
test("staff can remove a request and sign out invalidates the session", async () => {
  assert.equal(
    (await request(`/api/admin/requests/${reference}`, "DELETE", {}, true))
      .response.status,
    200,
  );
  assert.equal(
    (
      await request("/api/admin/state", "GET", undefined, true)
    ).result.requests.some((r) => r.reference === reference),
    false,
  );
  assert.equal(
    (await request("/api/admin/logout", "POST", {}, true)).response.status,
    200,
  );
  assert.equal(
    (await request("/api/admin/state", "GET", undefined, true)).response.status,
    401,
  );
});

test("admin can add and remove content, restore revisions and keep appointment history", async () => {
  await login();
  const state = (await request("/api/admin/state", "GET", undefined, true))
    .result;
  const changed = structuredClone(state.content);
  changed.dentists.push({
    ...changed.dentists[0],
    id: "doctor-new",
    name: "Dr New",
    imageUrl: "",
  });
  changed.services.push({
    ...changed.services[0],
    id: "service-new",
    name: "New service",
  });
  changed.copy.hero.title = "A new welcome";
  const first = await request(
    "/api/admin/content",
    "PUT",
    { version: state.version, content: changed },
    true,
  );
  assert.equal(first.response.status, 200);
  assert.equal(first.result.content.dentists.at(-1).name, "Dr New");
  assert.equal(
    (await request(`/api/admin/revisions/${state.version}`)).response.status,
    401,
  );
  const revision = (
    await request(
      `/api/admin/revisions/${state.version}`,
      "GET",
      undefined,
      true,
    )
  ).result;
  assert.deepEqual(revision.content, state.content);
  changed.services = [];
  changed.dentists = [];
  changed.faqs = [];
  changed.gallery.images = [];
  const removed = await request(
    "/api/admin/content",
    "PUT",
    { version: first.result.version, content: changed },
    true,
  );
  assert.equal(removed.response.status, 200);
  const html = await (await fetch(`${base}/`)).text();
  assert.ok(html.includes("A new welcome"));
  assert.ok(!html.includes('id="team"'));
  const restored = await request(
    "/api/admin/content",
    "PUT",
    { version: removed.result.version, content: revision.content },
    true,
  );
  assert.equal(restored.response.status, 200);
  assert.deepEqual(restored.result.content, state.content);
  assert.equal(
    (
      await request(
        "/api/admin/content/validate",
        "POST",
        { content: { bad: true } },
        true,
      )
    ).response.status,
    400,
  );
});

test("email settings and password changes are protected and survive restart", async () => {
  const original = (
    await request("/api/admin/settings", "GET", undefined, true)
  ).result.web3formsKey;
  assert.equal(
    (
      await request(
        "/api/admin/settings",
        "PUT",
        { web3formsKey: "private-secret" },
        true,
      )
    ).response.status,
    400,
  );
  assert.equal(
    (await request("/api/admin/settings", "PUT", { web3formsKey: "" }, true))
      .response.status,
    200,
  );
  assert.equal(
    (await request("/api/admin/settings", "GET", undefined, true)).result
      .web3formsKey,
    "",
  );
  const otherSession = await request("/api/admin/login", "POST", { password });
  const otherCookie = otherSession.response.headers
    .get("set-cookie")
    .split(";")[0];
  const nextPassword = randomBytes(24).toString("hex");
  assert.equal(
    (
      await request(
        "/api/admin/password",
        "PUT",
        { currentPassword: "wrong", newPassword: nextPassword },
        true,
      )
    ).response.status,
    400,
  );
  assert.equal(
    (
      await request(
        "/api/admin/password",
        "PUT",
        { currentPassword: password, newPassword: nextPassword },
        true,
      )
    ).response.status,
    200,
  );
  assert.equal(
    (await request("/api/admin/state", "GET", undefined, true)).response.status,
    200,
  );
  assert.equal(
    (
      await fetch(`${base}/api/admin/state`, {
        headers: { Cookie: otherCookie },
      })
    ).status,
    401,
  );
  child.kill();
  await new Promise((resolve) => child.once("exit", resolve));
  await start();
  assert.equal(
    (await request("/api/admin/login", "POST", { password })).response.status,
    401,
  );
  const signedIn = await request("/api/admin/login", "POST", {
    password: nextPassword,
  });
  assert.equal(signedIn.response.status, 200);
  cookie = signedIn.response.headers.get("set-cookie").split(";")[0];
  assert.equal(
    (await request("/api/admin/settings", "GET", undefined, true)).result
      .web3formsKey,
    "",
  );
  const state = (await request("/api/admin/state", "GET", undefined, true))
    .result;
  assert.equal(state.adminPasswordHash, undefined);
  assert.equal(state.settings, undefined);
  assert.equal(
    (
      await request(
        "/api/admin/password",
        "PUT",
        { currentPassword: nextPassword, newPassword: password },
        true,
      )
    ).response.status,
    200,
  );
  await request("/api/admin/settings", "PUT", { web3formsKey: original }, true);
});
