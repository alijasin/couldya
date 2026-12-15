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
    expect(recipient.url()).toBe(root + "#/image/v1/webp/80");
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

test("CV photo recipe works offline on a phone, remixes round-trip and Back restores the original", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const original = "/#/image/v1/jpeg/175";
  await page.goto(original);
  const photo = await noisyPhoto(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Remix recipe" }).click();
  await page.getByLabel("Maximum size (KB)").fill("100");
  await page.getByRole("combobox", { name: "Dimensions" }).selectOption("pad");
  const width = page.getByLabel("Width (px)");
  await width.fill("0");
  await expect(page.getByRole("alert")).toContainText("megapixels");
  await expect(page.getByLabel("Recipe link", { exact: true })).toHaveCount(0);
  await width.fill("400");
  await page.getByLabel("Height (px)").fill("500");
  const link = page.getByLabel("Recipe link", { exact: true });
  const cv = new URL("/#/image/v2/jpeg/100/auto/400x500/pad", page.url()).href;
  await expect(link).toHaveValue(cv);
  await expect(page).toHaveURL(cv);
  await page.locator("input[type=file]").first().setInputFiles(photo);
  await page.getByRole("button", { name: "Compress image" }).click();
  const preview = page.getByAltText("Converted preview");
  await expect(preview).toHaveJSProperty("naturalHeight", 500);
  await expect(preview).toHaveJSProperty("naturalWidth", 400);
  await expect(page.getByText(/400 × 500 px · .* bytes/)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: /Download JPEG/ }).click();
  const data = await readFile(await (await download).path());
  expect(data.byteLength).toBeLessThanOrEqual(100000);
  expect(data.subarray(0, 3)).toEqual(Buffer.from([255, 216, 255]));
  await page.getByLabel("Limit file size").uncheck();
  await expect(preview).toHaveCount(0);
  await page.getByLabel("Output format").selectOption("png");
  await page.getByRole("combobox", { name: "Dimensions" }).selectOption("crop");
  await page.getByLabel(/Left to right/).press("Home");
  await expect(link).toHaveValue(/png\/any\/auto\/400x500\/crop\/0\/50$/);
  await page.getByRole("button", { name: "Convert image" }).click();
  await expect(page.getByRole("link", { name: /Download PNG/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await page.goBack();
  await expect(page).toHaveURL(original);
  await expect(
    page.getByRole("heading", { name: "JPEG up to 175 KB" }),
  ).toBeVisible();
  await page.goForward();
  await expect(page.getByText(/Crop position/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Convert image" }),
  ).toBeDisabled();
});

test("real worker uses the requested crop, fit and white padding and rejects oversized PNG", async ({
  page,
  context,
}) => {
  await page.goto("/api/v1/example.html");
  await expect(page.getByRole("button", { name: "Run locally" })).toBeEnabled();
  await context.setOffline(true);
  const result = await page.evaluate(async () => {
    const url = new URL("sdk.js", location.href).href;
    const sdk: typeof import("@couldya/sdk") = await import(url);
    const canvas = new OffscreenCanvas(240, 80);
    const c = canvas.getContext("2d", { willReadFrequently: true })!;
    ["#ff0000", "#00ff00", "#0000ff"].forEach((color, i) => {
      c.fillStyle = color;
      c.fillRect(i * 80, 0, 80, 80);
    });
    const file = new File([await canvas.convertToBlob()], "stripes.png", {
      type: "image/png",
    });
    async function read(resize: import("@couldya/sdk").Resize) {
      const { tool } = sdk.parseImageRecipe(
        sdk.imageRecipe("png", undefined, { resize }).hash,
      );
      const output = await sdk.run(tool, { file });
      if (!(output instanceof Blob)) throw Error("Image required");
      const image = await createImageBitmap(output);
      c.drawImage(image, 0, 0);
      const pixel = (x: number, y: number) => [
        ...c.getImageData(x, y, 1, 1).data,
      ];
      const values = [image.width, image.height, pixel(15, 15), pixel(0, 0)];
      image.close();
      return values;
    }
    const box = { width: 30, height: 30 };
    const values = await Promise.all(
      [0, 50, 100].map((x) => read({ ...box, mode: "crop", x, y: 50 })),
    );
    const pad = await read({ ...box, mode: "pad" });
    const fit = await read({ ...box, mode: "fit" });
    const png = sdk.imageRecipe("png", 1, {
      resize: { mode: "pad", width: 600, height: 600 },
    });
    const tooBig = await sdk.run(png.tool, { file }).then(
      () => "unexpected fit",
      (e: Error) => e.message,
    );
    return { values, pad, fit, tooBig };
  });
  expect(result.values.map((row) => row[2])).toEqual([
    [255, 0, 0, 255],
    [0, 255, 0, 255],
    [0, 0, 255, 255],
  ]);
  expect(result.pad).toEqual([30, 30, [0, 255, 0, 255], [255, 255, 255, 255]]);
  expect(result.fit.slice(0, 2)).toEqual([30, 10]);
  expect(result.tooBig).toContain("chosen dimensions");
});

test("a downloaded crop recipe keeps its settings and leaves the source metadata behind", async ({
  page,
  context,
}) => {
  await page.goto("/#/image");
  await page.getByLabel("Output format").selectOption("webp");
  await context.setOffline(true);
  await page.getByRole("combobox", { name: "Dimensions" }).selectOption("crop");
  await page.getByLabel("Width (px)").fill("300");
  await page.getByLabel("Height (px)").fill("300");
  await page.getByLabel("Set maximum quality").check();
  await page.getByRole("slider", { name: /Quality/ }).press("ArrowLeft");
  await expect(page).toHaveURL(/webp\/200\/89\/300x300\/crop\/50\/50$/);
  const dl = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download package" }).click();
  const manifest = await readFile(await (await dl).path());
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Publisher" })
    .click();
  await page.locator("input[type=file]").setInputFiles({
    name: "photo.json",
    mimeType: "application/json",
    buffer: manifest,
  });
  await expect(page.getByRole("slider")).toHaveValue("89");
  const jpg = Buffer.from(
    await page.evaluate(
      () =>
        document.createElement("canvas").toDataURL("image/jpeg").split(",")[1],
    ),
    "base64",
  );
  // JPEG APP1 with a synthetic EXIF ImageDescription tag.
  const marker = Buffer.from("synthetic-description\0");
  const exif = Buffer.concat([
    Buffer.from("45786966000049492a000800000001000e010200", "hex"),
    Buffer.from([marker.length, 0, 0, 0, 26, 0, 0, 0, 0, 0, 0, 0]),
    marker,
  ]);
  const buffer = Buffer.concat([
    jpg.subarray(0, 2),
    Buffer.from([255, 225, 0, exif.length + 2]),
    exif,
    jpg.subarray(2),
  ]);
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({ name: "synthetic.jpg", mimeType: "image/jpeg", buffer });
  await page.getByRole("button", { name: "Convert image" }).click();
  await expect(page.getByText(/300 × 300 px · .* bytes/)).toBeVisible();
  const saved = page.waitForEvent("download");
  await page.getByRole("link", { name: /Download WEBP/ }).click();
  const bytes = await readFile(await (await saved).path());
  expect(bytes.includes(marker)).toBe(false);
  expect(bytes.includes(Buffer.from("EXIF"))).toBe(false);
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
