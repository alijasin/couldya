import { expect, test } from "@playwright/test";

const site = process.env.COULDYA_URL ?? "/";

test.describe("phone scorecards", () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 360, height: 800 },
  });
  test("published checks stay separate from local examples on a phone", async ({
    page,
    context,
  }) => {
    await page.goto(site + "tools/volunteer-groups/");
    const trigger = page.getByRole("button", { name: "5 build tests passed" });
    await expect(trigger).toBeVisible();
    await context.setOffline(true);
    await page.getByRole("button", { name: "Check examples" }).tap();
    await expect(page.getByText("3 of 3 matched")).toBeVisible();
    await trigger.tap();
    const dialog = page.getByRole("dialog", { name: "OnlyFuncs test results" });
    await expect(
      dialog.getByRole("heading", { name: "Author examples · 3" }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: "Independent review cases · 2" }),
    ).toBeVisible();
    await expect(dialog.getByRole("listitem")).toHaveCount(5);
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await dialog.getByRole("button", { name: "Close test results" }).tap();
    await page.getByLabel(/Volunteer names/).fill("Alice");
    await expect(page.getByText("3 of 3 matched")).toHaveCount(0);
    await expect(trigger).toBeVisible();
  });

  test("opens versioned evidence offline and switches to the correct report", async ({
    page,
    context,
    request,
  }) => {
    const report: import("@couldya/sdk").QualityReport = await (
      await request.get(site + "api/v1/quality.json")
    ).json();
    await page.goto(site + "#/catalog/image-converter");
    const dialog = page.getByRole("dialog", { name: "OnlyFuncs test results" });
    const trigger = page.getByRole("button", { name: /tests? passed/ });
    await expect(trigger).toBeVisible();
    await context.setOffline(true);
    for (const id of ["image-converter", "word-counter"]) {
      if (id === "word-counter") {
        await page.getByText("Back to catalog").tap();
        await page.getByRole("link", { name: /Word counter/ }).tap();
      }
      const entry = report.results.find((r) => r.id === id)!;
      await expect(trigger).toContainText(
        entry.checks.length + " build tests passed",
      );
      await trigger.tap();
      await expect(dialog).toContainText("v" + entry.version);
      await expect(dialog).toContainText(report.browser);
      await expect(dialog.getByRole("listitem")).toHaveText(
        entry.checks.map((c) => c.name),
      );
      await dialog.getByText("Build fingerprints").tap();
      for (const hash of [
        entry.manifestSha256,
        report.sdkSha256,
        report.runnerBuild,
      ]) {
        await expect(dialog.getByText(hash)).toBeVisible();
      }
      expect(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(360);
      await dialog.getByRole("button", { name: "Close test results" }).tap();
      await expect(dialog).not.toBeVisible();
    }
  });
});

test("changed drafts and local copies do not inherit platform test results", async ({
  page,
  request,
}) => {
  const { tools } = await (
    await request.get(site + "api/v1/catalog.json")
  ).json();
  const original = tools.find((t: { id: string }) => t.id === "word-counter");
  await page.goto(site);
  const upload = async (tool: unknown) =>
    page.locator('input[type="file"]').setInputFiles({
      name: "example.couldya.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(tool)),
    });
  await upload(original);
  await expect(
    page.getByRole("button", { name: /tests? passed/ }),
  ).toBeVisible();
  await page.getByText("Choose another package").click();
  await upload({
    ...original,
    recipe: { kind: "script", source: "return text;" },
  });
  const unknown = page.getByRole("button", {
    name: "No matching build report",
  });
  await unknown.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("no matching build results");
  await expect(dialog.getByRole("listitem")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(unknown).toBeFocused();
  await page.getByText("Choose another package").click();
  await upload({ ...original, id: "local-counter" });
  await page.getByText("Publish locally").click();
  await expect(page.getByText("Published locally")).toBeVisible();
  await expect(unknown).toBeVisible();
});
