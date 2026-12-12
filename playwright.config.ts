import { defineConfig } from "@playwright/test";
import { randomBytes, scryptSync } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const password = process.env.CLINIC_TEST_PASSWORD || randomBytes(24).toString("hex");
const salt = randomBytes(16).toString("hex");
process.env.CLINIC_TEST_PASSWORD = password;
process.env.CLINIC_TEST_DATA ||= mkdtempSync(join(tmpdir(), "jaskani-browser-"));
export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  timeout: 30000,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4174",
    viewport: { width: 1440, height: 1000 },
    screenshot: "only-on-failure",
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
      args: ["--no-sandbox"],
    },
  },
  webServer: {
    command: "node server/index.mjs",
    url: "http://127.0.0.1:4174/healthz",
    reuseExistingServer: false,
    env: {
      PORT: "4174",
      HOST: "127.0.0.1",
      SITE_ORIGIN: "http://127.0.0.1:4174",
      DATA_DIR: process.env.CLINIC_TEST_DATA,
      ADMIN_PASSWORD_HASH: `${salt}:${scryptSync(password, salt, 64).toString("hex")}`,
      WEB3FORMS_KEY: "",
      VITE_WEB3FORMS_KEY: "",
    },
  },
});
