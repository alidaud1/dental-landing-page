import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
const output = "/tmp/jaskani-redesign";
mkdirSync(output, { recursive: true });
test("responsive layout, true 3D enhancement and contact destinations", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator(".hero-art .tooth-canvas")).toHaveClass(/is-ready/);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (width === 390)
      await page.screenshot({ path: `${output}/mobile-hero.png` });
  }
  await page.screenshot({ path: `${output}/hero.png` });
  const maps = page.getByRole("link", { name: "Get directions", exact: true });
  await expect(maps).toHaveAttribute(
    "href",
    "https://maps.app.goo.gl/6Mppky9PFgNH1QDF7",
  );
  expect(
    await page.locator('a[href="tel:+923151932127"]').count(),
  ).toBeGreaterThan(2);
  expect(
    await page.locator('a[href^="https://wa.me/923151932127"]').count(),
  ).toBeGreaterThan(2);
  await page.locator("#services").scrollIntoViewIfNeeded();
  await expect(page.locator(".treatment-art .tooth-canvas")).toHaveClass(
    /is-ready/,
    { timeout: 15000 },
  );
  await page.getByRole("tab", { name: "02 Restore your smile" }).click();
  await page
    .getByRole("button", { name: "Crown & Bridge", exact: true })
    .click();
  await expect(page.locator(".treatment-art .tooth-visual")).toHaveClass(
    /tooth-crown/,
  );
  await page.evaluate(async () => {
    for (const img of document.images) img.loading = "eager";
    await Promise.all(
      [...document.images].map((img) => img.decode().catch(() => {})),
    );
  });
  await page.screenshot({ path: `${output}/desktop.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight),
  ).toBeLessThan(10000);
  await page.screenshot({ path: `${output}/mobile.png`, fullPage: true });
  expect(errors).toEqual([]);
});
test("mobile treatment and dentist requests land on a visible name field", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("tab", { name: "02 Restore your smile" }).click();
  await page
    .getByRole("button", { name: "Root Canal Treatment", exact: true })
    .click();
  await page.getByRole("button", { name: "Ask about this treatment" }).click();
  await expect(page.locator("select[name=service]")).toHaveValue(
    "Root Canal Treatment",
  );
  await expect(page.locator("input[name=name]")).toBeFocused();
  await expect
    .poll(() =>
      page.locator("input[name=name]").evaluate((el) => {
        const b = el.getBoundingClientRect();
        return b.top >= 72 && b.bottom < innerHeight;
      }),
    )
    .toBe(true);
  await page.screenshot({ path: `${output}/mobile-booking.png` });
  await page
    .getByRole("button", { name: "Request an appointment with Dr Adnan" })
    .click();
  await expect(page.locator("select[name=dentist]")).toHaveValue("Dr Adnan");
  await expect(page.locator("select[name=service]")).toHaveValue(
    "Root Canal Treatment",
  );
});
test("validation and retry preserve details and request identity", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Send appointment request" }).click();
  await expect(page.locator("[aria-invalid=true]")).toHaveCount(4);
  await page.locator("input[name=name]").fill("QA Retry");
  await page.locator("input[name=phone]").fill("03001234567");
  await page
    .locator("select[name=service]")
    .selectOption("Dental Consultation");
  await page.locator("input[name=consent]").check();
  const ids: string[] = [];
  await page.route("**/api/appointments", async (route) => {
    ids.push(route.request().postDataJSON().requestId);
    await route.fulfill({
      status: ids.length === 1 ? 500 : 201,
      contentType: "application/json",
      body: JSON.stringify(
        ids.length === 1
          ? { success: false }
          : { success: true, reference: "JD-TEST" },
      ),
    });
  });
  await page.getByRole("button", { name: "Send appointment request" }).click();
  await expect(
    page.getByText("We couldn’t confirm delivery", { exact: true }),
  ).toBeVisible();
  await expect(page.locator("input[name=name]")).toHaveValue("QA Retry");
  await expect(
    page.getByRole("link", { name: "Send on WhatsApp", exact: true }),
  ).toHaveAttribute("href", /QA%20Retry/);
  await page.getByRole("button", { name: "Send appointment request" }).click();
  await expect(
    page.getByText("Request received. Thank you!", { exact: true }),
  ).toBeVisible();
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBe(ids[1]);
});
test("request reaches staff inbox and content publishing updates server-rendered HTML", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page.locator("input[name=name]").fill("Browser QA Patient");
  await page.locator("input[name=phone]").fill("03001234567");
  await page
    .locator("select[name=service]")
    .selectOption("Dental Consultation");
  await page.locator("input[name=consent]").check();
  await page.getByRole("button", { name: "Send appointment request" }).click();
  await expect(
    page.getByText("Request received. Thank you!", { exact: true }),
  ).toBeVisible();
  await page.goto("/admin");
  await page
    .getByLabel("Staff password")
    .fill(process.env.CLINIC_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Browser QA Patient" }),
  ).toBeVisible();
  await page.screenshot({ path: `${output}/staff-inbox.png`, fullPage: true });
  await page.getByRole("button", { name: "Website content" }).click();
  await page
    .getByRole("textbox", { name: "Holiday or closure notice", exact: true })
    .fill("QA opening-hours notice");
  await page
    .getByRole("button", { name: "Publish changes", exact: true })
    .first()
    .click();
  await expect(page.locator(".admin-success")).toContainText("Published.");
  const html = await (await request.get("/")).text();
  expect(html).toContain("QA opening-hours notice");
  expect(html).not.toContain("Browser QA Patient");
  await page
    .getByRole("textbox", { name: "Holiday or closure notice", exact: true })
    .fill("");
  await page
    .getByRole("button", { name: "Publish changes", exact: true })
    .first()
    .click();
  await expect(page.locator(".admin-success")).toContainText("Published.");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
});
test("menu, FAQ, gallery and reduced-motion behavior", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("dialog", { name: "Site menu" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
  await page
    .getByRole("button", { name: "How do I make an appointment?" })
    .click();
  await expect(
    page.getByRole("button", { name: "How do I make an appointment?" }),
  ).toHaveAttribute("aria-expanded", "true");
  await page
    .getByRole("button", { name: "View the clinic treatment room" })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollBehavior,
    ),
  ).toBe("auto");
  const broken = await page
    .locator('a[href^="#"]')
    .evaluateAll((links) =>
      links
        .map((a) => a.getAttribute("href")!)
        .filter((href) => !document.getElementById(href.slice(1))),
    );
  expect(broken).toEqual([]);
});
test("homepage and privacy are usable without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4174/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "A little care.",
  );
  await expect(page.locator(".appointment-form")).toBeHidden();
  await page.goto("http://127.0.0.1:4174/privacy");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Privacy notice",
  );
  await context.close();
});

test("inbox notification uses legacy browser FormData and reports provider acceptance", async ({
  page,
}) => {
  let saved = false;
  let emails = 0;
  let outcome = "";
  await page.route("**/api/appointments", async (route) => {
    saved = true;
    await route.fulfill({
      json: {
        success: true,
        reference: "JD-EMAIL-TEST",
        email: {
          key: "00000000-0000-4000-8000-000000000001",
          token: "test-only-token",
          required: true,
        },
      },
    });
  });
  await page.route("https://api.web3forms.com/submit", async (route) => {
    expect(saved).toBe(true);
    expect(route.request().headers()["content-type"]).toContain(
      "multipart/form-data; boundary=",
    );
    expect(route.request().postData()).toContain("JD-EMAIL-TEST");
    expect(route.request().postData()).toContain("Email Flow QA");
    emails++;
    await route.fulfill({ json: { success: true } });
  });
  await page.route("**/api/appointments/notification", async (route) => {
    const report = route.request().postDataJSON();
    expect(report.token).toBe("test-only-token");
    outcome = report.outcome;
    await route.fulfill({ json: { success: true } });
  });
  await page.goto("/");
  await page.locator("input[name=name]").fill("Email Flow QA");
  await page.locator("input[name=phone]").fill("03001234567");
  await page
    .locator("select[name=service]")
    .selectOption("Dental Consultation");
  await page.locator("input[name=consent]").check();
  await page.getByRole("button", { name: "Send appointment request" }).click();
  await expect(
    page.getByText("Request received. Thank you!", { exact: true }),
  ).toBeVisible();
  expect(emails).toBe(1);
  expect(outcome).toBe("accepted");
});

test("a rejected email keeps the saved inbox request and reports failure", async ({
  page,
}) => {
  let outcome = "";
  await page.route("**/api/appointments", (route) =>
    route.fulfill({
      json: {
        success: true,
        reference: "JD-FAIL-TEST",
        email: {
          key: "00000000-0000-4000-8000-000000000001",
          token: "test-only-token",
          required: true,
        },
      },
    }),
  );
  await page.route("https://api.web3forms.com/submit", (route) =>
    route.fulfill({
      status: 403,
      contentType: "text/html",
      body: "Provider blocked request",
    }),
  );
  await page.route("**/api/appointments/notification", async (route) => {
    outcome = route.request().postDataJSON().outcome;
    await route.fulfill({ json: { success: true } });
  });
  await page.goto("/");
  await page.locator("input[name=name]").fill("Email Rejection QA");
  await page.locator("input[name=phone]").fill("03001234567");
  await page
    .locator("select[name=service]")
    .selectOption("Dental Consultation");
  await page.locator("input[name=consent]").check();
  await page.getByRole("button", { name: "Send appointment request" }).click();
  await expect(
    page.getByText("Request received. Thank you!", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Reference: JD-FAIL-TEST")).toBeVisible();
  expect(outcome).toBe("failed");
});
