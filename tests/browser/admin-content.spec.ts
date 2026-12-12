import { test, expect } from "@playwright/test";
async function signIn(page: import("@playwright/test").Page) {
  await page.goto("/admin");
  await page
    .getByLabel("Staff password")
    .fill(process.env.CLINIC_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page
    .getByRole("button", { name: "Website content", exact: true })
    .click();
}
test("client adds a doctor and service, previews, publishes, deletes and restores without code", async ({
  page,
}) => {
  test.setTimeout(90000);
  await signIn(page);
  const original = await (await page.request.get("/api/admin/state")).json();
  await page.getByRole("button", { name: "Doctors", exact: true }).click();
  await page.getByRole("button", { name: "Add doctor", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Dr Client Added");
  await page
    .getByLabel("About this doctor", { exact: true })
    .fill("A profile managed by the clinic.");
  await page
    .locator("input[type=file]")
    .setInputFiles("src/assets/images/team/dr-adnan-400.webp");
  await expect(
    page.getByText(
      "Image ready. Publish when you are happy with your changes.",
    ),
  ).toBeVisible();
  await page
    .getByLabel("Photo description", { exact: true })
    .fill("Portrait of Dr Client Added");
  await page.getByRole("button", { name: "Services", exact: true }).click();
  await page.getByRole("button", { name: "Add service", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Client-added treatment");
  await page
    .locator(".cms-item-fields")
    .getByRole("textbox", { name: "Description", exact: true })
    .fill("A treatment description managed by the clinic.");
  await page
    .getByRole("button", {
      name: "Move Client-added treatment up",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Home page", exact: true }).click();
  await page
    .getByLabel("Heading", { exact: true })
    .first()
    .fill("A welcome managed by the clinic");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  const preview = page.frameLocator('iframe[title="Website draft preview"]');
  await expect(preview.getByRole("heading", { level: 1 })).toContainText(
    "A welcome managed by the clinic",
  );
  await expect(preview.locator("input[name=name]")).toBeDisabled();
  await expect(
    preview.getByRole("heading", { name: "Dr Client Added", exact: true }),
  ).toBeVisible();
  expect(
    (await (await page.request.get("/api/content")).json()).copy.hero.title,
  ).toBe(original.content.copy.hero.title);
  await page
    .getByRole("button", { name: "Close preview", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Publish changes", exact: true })
    .click();
  await expect(page.locator(".admin-success")).toContainText("Published.");
  const published = await (await page.request.get("/")).text();
  expect(published).toContain("A welcome managed by the clinic");
  expect(published).toContain("Dr Client Added");
  expect(published).toContain("Client-added treatment");
  await page.getByRole("button", { name: "Doctors", exact: true }).click();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.screenshot({
    path: "/tmp/jaskani-redesign/admin-doctors.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByLabel("Choose a section", { exact: true })
    .selectOption("faqs");
  await expect(
    page.getByRole("button", { name: "Add question", exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Choose a section", { exact: true })
    .selectOption("doctors");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.screenshot({
    path: "/tmp/jaskani-redesign/admin-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 1440, height: 1000 });
  page.on("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Delete Dr Client Added", exact: true })
    .click();
  await page.getByRole("button", { name: "Services", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete Client-added treatment", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Publish changes", exact: true })
    .click();
  await expect(page.locator(".admin-success")).toContainText("Published.");
  expect(
    (await (await page.request.get("/api/content")).json()).dentists.some(
      (d: { name: string }) => d.name === "Dr Client Added",
    ),
  ).toBe(false);
  await page.getByRole("button", { name: "Backups", exact: true }).click();
  await page
    .locator(".cms-revision")
    .filter({ hasText: `Version ${original.version} ·` })
    .getByRole("button", { name: "Restore as draft" })
    .click();
  await expect(page.locator(".admin-success")).toContainText(
    "Backup loaded as a draft",
  );
  await page
    .getByRole("button", { name: "Publish changes", exact: true })
    .click();
  await expect(page.locator(".admin-success")).toContainText("Published.");
  expect(
    (await (await page.request.get("/api/content")).json()).copy.hero.title,
  ).toBe(original.content.copy.hero.title);
});
test("empty collections and disabled WhatsApp leave a usable website and booking form", async ({
  page,
}) => {
  await signIn(page);
  const state = await (await page.request.get("/api/admin/state")).json();
  const content = structuredClone(state.content);
  content.services = [];
  content.dentists = [];
  content.faqs = [];
  content.gallery.images = [];
  content.journeySteps = [];
  content.clinic.whatsappEnabled = false;
  content.appearance.show3d = false;
  const response = await page.request.put("/api/admin/content", {
    headers: { Origin: "http://127.0.0.1:4174" },
    data: { version: state.version, content },
  });
  expect(response.ok()).toBe(true);
  try {
    await page.goto("/");
    await expect(page.locator("#services")).toHaveCount(0);
    await expect(page.locator("#team")).toHaveCount(0);
    await expect(page.locator("#gallery")).toHaveCount(0);
    await expect(page.locator('a[href^="https://wa.me/"]')).toHaveCount(0);
    await expect(page.locator("select[name=service] option")).toHaveCount(2);
    await expect(page.locator("select[name=dentist] option")).toHaveCount(1);
    await expect(page.locator("input[name=name]")).toBeVisible();
    const broken = await page
      .locator('a[href^="#"]')
      .evaluateAll((links) =>
        links
          .map((a) => a.getAttribute("href")!)
          .filter((href) => !document.getElementById(href.slice(1))),
      );
    expect(broken).toEqual([]);
  } finally {
    const current = await (await page.request.get("/api/admin/state")).json();
    await page.request.put("/api/admin/content", {
      headers: { Origin: "http://127.0.0.1:4174" },
      data: { version: current.version, content: state.content },
    });
  }
});
