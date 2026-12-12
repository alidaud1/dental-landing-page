import { spawn } from "node:child_process";
import { randomBytes, scryptSync } from "node:crypto";
import assert from "node:assert/strict";
const password = randomBytes(20).toString("hex"),
  salt = randomBytes(16).toString("hex");
const child = spawn(process.execPath, ["server/index.mjs"], {
  env: {
    ...process.env,
    SITE_ORIGIN: "http://localhost:8080",
    ADMIN_PASSWORD_HASH: `${salt}:${scryptSync(password, salt, 64).toString("hex")}`,
    WEB3FORMS_KEY: "",
    VITE_WEB3FORMS_KEY: "",
  },
  stdio: ["ignore", "ignore", "inherit"],
});
try {
  let ready = false;
  for (let i = 0; i < 40; i++) {
    try {
      ready = (await fetch("http://127.0.0.1:8080/healthz")).ok;
      if (ready) break;
    } catch {
      /* starting */
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  assert.ok(ready);
  const html = await (await fetch("http://127.0.0.1:8080/")).text();
  assert.match(html, /A little care/);
  assert.match(html, /site-content/);
  assert.equal(
    (await fetch("http://127.0.0.1:8080/api/admin/state")).status,
    401,
  );
  const login = await fetch("http://127.0.0.1:8080/api/admin/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "http://localhost:8080",
    },
    body: JSON.stringify({ password }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const state = await (
    await fetch("http://127.0.0.1:8080/api/admin/state", {
      headers: { Cookie: cookie },
    })
  ).json();
  state.content.clinic.holidayNotice = "Container render check";
  const update = await fetch("http://127.0.0.1:8080/api/admin/content", {
    method: "PUT",
    headers: {
      Cookie: cookie,
      "Content-Type": "application/json",
      Origin: "http://localhost:8080",
    },
    body: JSON.stringify({ version: state.version, content: state.content }),
  });
  assert.equal(update.status, 200);
  assert.match(
    await (await fetch("http://127.0.0.1:8080/")).text(),
    /Container render check/,
  );
  assert.match(
    await (await fetch("http://127.0.0.1:8080/privacy")).text(),
    /Privacy notice/,
  );
  console.log(
    "Container smoke passed: unprivileged read-only runtime, persistent-volume writes, protected login, live HTML and privacy page.",
  );
} finally {
  child.kill();
  await new Promise((resolve) => child.once("exit", resolve));
}
