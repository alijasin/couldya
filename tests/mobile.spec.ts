import { test, expect } from "@playwright/test";

test.use({
  isMobile: true,
  hasTouch: true,
  viewport: { width: 360, height: 800 },
});

test("open converter link on a phone, choose a photo and save offline", async ({
  page,
  context,
}) => {
  const site = process.env.COULDYA_URL ?? "/";
  await page.goto(site + "#/catalog/image-converter");
  await expect(
    page.getByRole("heading", { name: "Image converter" }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const jpg = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1440;
    return canvas.toDataURL("image/jpeg").split(",")[1];
  });
  const checkWidth = async () => {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(360);
  };
  await checkWidth();
  await page.getByText("Works in airplane mode").tap();
  await expect(page.getByText(/automatic backups/)).toBeVisible();
  await page.getByText("Works in airplane mode").tap();
  await context.setOffline(true);
  const camera = page.waitForEvent("filechooser");
  await page.getByText("Take photo", { exact: true }).tap();
  const capture = await camera;
  expect(await capture.element().getAttribute("capture")).toBe("environment");
  await capture.setFiles({
    name: "camera.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(jpg, "base64"),
  });
  await expect(page.getByText("camera.jpg")).toBeVisible();
  await page.getByRole("button", { name: "Remove image" }).tap();
  const chooser = page.waitForEvent("filechooser");
  await page.getByText("Choose image", { exact: true }).tap();
  await (
    await chooser
  ).setFiles({
    name: "IMG_20261214_211531_photo_with_a_long_file_name.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(jpg, "base64"),
  });
  await checkWidth();
  await page.getByRole("combobox").selectOption("webp");
  await page.getByRole("button", { name: "Convert image" }).tap();
  await expect(page.getByAltText("Converted preview")).toHaveJSProperty(
    "naturalHeight",
    1440,
  );
  await checkWidth();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: /Download WEBP/ }).tap();
  expect((await download).suggestedFilename()).toMatch(/\.webp$/);
});
