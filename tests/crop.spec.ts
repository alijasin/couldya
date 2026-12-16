import { test, expect, type Page, type Locator } from "@playwright/test";

const site = process.env.COULDYA_URL ?? "/";
test.use({
  viewport: { width: 320, height: 680 },
  isMobile: true,
  hasTouch: true,
});

async function split(page: Page, vertical = false) {
  const png = await page.evaluate((vertical) => {
    const canvas = document.createElement("canvas");
    canvas.width = vertical ? 600 : 1200;
    canvas.height = vertical ? 1200 : 600;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = vertical ? "lime" : "red";
    ctx.fillRect(0, 0, 600, 600);
    ctx.fillStyle = vertical ? "yellow" : "blue";
    ctx.fillRect(vertical ? 0 : 600, vertical ? 600 : 0, 600, 600);
    return canvas.toDataURL().split(",")[1];
  }, vertical);
  return {
    name: "private.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  };
}

async function center(locator: Locator) {
  return locator.evaluate(async (el: HTMLImageElement | HTMLCanvasElement) => {
    if (el instanceof HTMLImageElement) await el.decode();
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.drawImage(el, 0, 0, 100, 100);
    return [...ctx.getImageData(50, 50, 1, 1).data];
  });
}
test("offline crop follows both axes without converting or retaining a stale download", async ({
  page,
  context,
}) => {
  await page.goto(site + "#/image/v2/png/any/auto/300x300/crop/50/50");
  const picker = page.locator("input[type=file]").first();
  await expect(picker).toBeAttached();
  await expect(page.getByLabel(/Left to right/)).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await context.setOffline(true);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith("http")) requests.push(r.url());
  });
  const preview = page.getByRole("img", { name: "Crop preview" });
  const output = page.getByAltText("Converted preview");
  const slider = page.getByLabel(/Left to right/);
  const workers: unknown[] = [];
  page.on("worker", (worker) => workers.push(worker));
  await picker.setInputFiles(await split(page));
  await expect(preview).toBeVisible();
  const count = workers.length;
  await slider.press("Home");
  expect(await center(preview)).toEqual([255, 0, 0, 255]);
  await slider.press("End");
  expect(await center(preview)).toEqual([0, 0, 255, 255]);
  expect(workers).toHaveLength(count);
  await expect(output).toHaveCount(0);
  await page.getByRole("button", { name: "Convert image" }).tap();
  await expect(output).toBeVisible();
  expect(await center(output)).toEqual(await center(preview));
  await slider.press("Home");
  await expect(output).toHaveCount(0);
  await expect(
    page
      .locator("a[download][href^='blob:']")
      .filter({ hasText: "Download PNG" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Remove image" }).tap();
  await expect(preview).toHaveCount(0);
  await picker.setInputFiles(await split(page, true));
  const y = page.getByLabel(/Top to bottom/);
  await y.press("Home");
  await expect.poll(() => center(preview)).toEqual([0, 255, 0, 255]);
  await y.press("End");
  expect(await center(preview)).toEqual([255, 255, 0, 255]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  expect(page.url()).not.toContain("private");
  expect(requests).toEqual([]);
});

test("incomplete or invalid sizes, mode changes and bad files remove the frame", async ({
  page,
}) => {
  await page.goto(site + "#/image/v2/png/any/auto/300x300/crop/50/50");
  const picker = page.locator("input[type=file]").first();
  const preview = page.getByRole("img", { name: "Crop preview" });
  const width = page.getByLabel("Width (px)");
  await picker.setInputFiles(await split(page));
  await expect(preview).toBeVisible();
  await width.fill("");
  await expect(preview).toHaveCount(0);
  await width.fill("99999");
  await expect(preview).toHaveCount(0);
  await width.fill("1200");
  await expect(preview).toHaveJSProperty("width", 512);
  const mode = page.getByRole("combobox", { name: "Dimensions" });
  await mode.selectOption("fit");
  await expect(preview).toHaveCount(0);
  await mode.selectOption("crop");
  await page.getByRole("button", { name: "Remove image" }).tap();
  await expect(preview).toHaveCount(0);
  await picker.setInputFiles({
    name: "broken.png",
    mimeType: "image/png",
    buffer: Buffer.from("invalid"),
  });
  await expect(page.getByText(/Crop preview unavailable/)).toBeVisible();
  await expect(preview).toHaveCount(0);
  await page.getByRole("button", { name: "Remove image" }).tap();
  await expect(preview).toHaveCount(0);
  await picker.setInputFiles(await split(page));
  await expect(preview).toBeVisible();
});
