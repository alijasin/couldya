import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function noisyPhoto(page: Page) {
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = 320;
    const ctx = canvas.getContext("2d")!;
    const pixels = ctx.createImageData(480, 320);
    let seed = 41;
    for (let i = 0; i < pixels.data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      pixels.data[i] = i % 4 === 3 ? 255 : seed >>> 24;
    }
    ctx.putImageData(pixels, 0, 0);
    return canvas.toDataURL().split(",")[1];
  });
  return {
    name: "private-name.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  };
}

test("phone shares settings offline, a fresh recipient runs and remixes without indexing", async ({
  browser,
  page,
  context,
  request,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/?private=do-not-forward");
  await page.getByRole("link", { name: /Create an image recipe/ }).click();
  const size = page.getByLabel("Maximum size (KB)");
  await expect(size).toHaveValue("200");
  const root = new URL("./", page.url()).href;
  const link = page.getByLabel("Recipe link", { exact: true });
  await expect(link).toHaveValue(root + "#/image/v1/jpeg/200");
  const photo = await noisyPhoto(page);
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith("http")) sent.push(r.url());
  });
  await context.setOffline(true);
  await size.fill("25.5");
  await expect(link).toHaveCount(0);
  await expect(page.getByRole("alert")).toContainText("whole number");
  await size.fill("25");
  await page.locator("input[type=file]").first().setInputFiles(photo);
  const original = await link.inputValue();
  expect(original).toBe(root + "#/image/v1/jpeg/25");
  await page.getByRole("button", { name: "Copy recipe link" }).press("Enter");
  await expect(page.getByText(/Link copied|copy it manually/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  expect(sent).toEqual([]);

  const recipient = await browser.newPage({
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    isMobile: true,
  });
  try {
    await recipient.goto(original);
    await expect(
      recipient.getByRole("heading", { name: "JPEG up to 25 KB" }),
    ).toBeVisible();
    const run = recipient.getByRole("button", { name: "Compress image" });
    await expect(run).toBeDisabled();
    await expect(recipient.getByText("Unlisted")).toBeVisible();
    await expect(recipient.getByText("private-name.png")).toHaveCount(0);
    await recipient.context().setOffline(true);
    await recipient.locator("input[type=file]").first().setInputFiles(photo);
    const preview = recipient.getByAltText("Converted preview");
    await expect(preview).toHaveCount(0);
    const check = async (format: string, limitKB: number) => {
      await run.tap();
      await expect(preview).toHaveJSProperty("naturalHeight", 320);
      await expect(preview).toHaveJSProperty("naturalWidth", 480);
      const saved = recipient.waitForEvent("download");
      await recipient.getByRole("link", { name: "Download " + format }).tap();
      const bytes = await readFile(await (await saved).path());
      expect(bytes.length).toBeGreaterThan(0);
      expect(bytes.length).toBeLessThanOrEqual(limitKB * 1000);
      expect(
        await recipient.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(360);
    };
    await check("JPEG", 25);
    await recipient.getByRole("button", { name: "Remix recipe" }).tap();
    const cap = recipient.getByLabel("Maximum size (KB)");
    await cap.fill("1");
    await expect(preview).toHaveCount(0);
    await run.tap();
    await expect(recipient.getByRole("alert")).toContainText(
      "original dimensions",
    );
    await expect(
      recipient.getByRole("link", { name: /Download JPEG/ }),
    ).toHaveCount(0);
    await cap.fill("80");
    await recipient.getByLabel("Output format").selectOption("webp");
    await check("WEBP", 80);
    await expect(
      recipient.getByLabel("Recipe link", { exact: true }),
    ).toHaveValue(root + "#/image/v1/webp/80");
    expect(recipient.url()).toBe(original);
    expect(await recipient.evaluate(() => localStorage.length)).toBe(0);
    const saved = recipient.waitForEvent("download");
    await recipient.getByRole("link", { name: "Download package" }).tap();
    const manifest = JSON.parse(
      await readFile(await (await saved).path(), "utf8"),
    );
    expect(manifest.recipe).toEqual({
      kind: "image",
      formats: ["webp"],
      quality: 100,
      maxOutputKB: 80,
    });
    expect(JSON.stringify(manifest)).not.toContain("private-name");
    for (const artifact of [
      "api/v1/discovery.json",
      "api/v1/catalog.json",
      "sitemap.xml",
    ])
      expect(await (await request.get(artifact)).text()).not.toContain(
        manifest.id,
      );
    await recipient.getByRole("link", { name: /Catalog/ }).tap();
    await expect(recipient.getByText(manifest.name)).toHaveCount(0);
  } finally {
    await recipient.close();
  }
});

test("malformed recipes fail closed and permanent tool URLs share from the site root", async ({
  page,
}) => {
  await page.goto("/#/image/v1/jpeg/12?text=ignore");
  await expect(page.getByRole("alert")).toContainText("invalid");
  await expect(page.locator("input")).toHaveCount(0);
  await page.goto("/tools/image-converter/");
  await page.getByRole("link", { name: "Create a size recipe" }).click();
  await expect(page.getByLabel("Recipe link", { exact: true })).toHaveValue(
    new URL("/#/image/v1/jpeg/200", page.url()).href,
  );
});

test("standalone SDK creates and executes the same recipe offline", async ({
  page,
  context,
}) => {
  await page.goto("/api/v1/example.html");
  await expect(page.getByRole("button", { name: "Run locally" })).toBeEnabled();
  await context.setOffline(true);
  const result = await page.evaluate(async () => {
    const url = new URL("sdk.js", location.href).href;
    const sdk: typeof import("@couldya/sdk") = await import(url);
    const share = sdk.imageRecipe("webp", 5);
    const { tool } = sdk.parseImageRecipe(share.hash);
    const blob = await sdk.run(tool, { file: await sdk.sampleImage() });
    if (!(blob instanceof Blob)) throw Error("Image output expected");
    return [share.hash, blob.type, blob.size];
  });
  expect(result.slice(0, 2)).toEqual(["#/image/v1/webp/5", "image/webp"]);
  expect(result[2]).toBeLessThanOrEqual(5000);
});
