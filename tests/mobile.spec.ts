import { test, expect } from "@playwright/test";

test.use({
  isMobile: true,
  hasTouch: true,
  viewport: { width: 360, height: 800 },
});

test("compare lists offline on a phone and correct separator errors", async ({
  page,
  context,
}) => {
  await page.goto((process.env.COULDYA_URL ?? "/") + "#/catalog");
  const link = page.getByRole("link", { name: /Compare lists/ });
  await expect(link).toBeVisible();
  await context.setOffline(true);
  await link.tap();
  await page.getByRole("button", { name: /tests passed/ }).tap();
  const report = page.getByRole("dialog");
  await expect(report).toContainText("v1.0.1");
  await expect(report).toContainText("Preserves case and internal spaces");
  await report.getByRole("button", { name: "Close test results" }).tap();
  const input = page.getByLabel("Input text");
  const run = page.getByRole("button", { name: "Run utility" });
  const output = page.getByLabel("Output");
  const warning = page.getByRole("alert");
  for (const [text, message] of [
    ["private-example\nb", "blank line between the lists"],
    ["private-example\n\nb\n\nc", "Found more than two lists"],
  ]) {
    await input.fill(text);
    await expect(warning).toHaveCount(0);
    await run.tap();
    await expect(warning).toContainText(message);
    await expect(warning).not.toContainText("private-example");
    await expect(input).toHaveValue(text);
    await expect(output).toHaveCount(0);
  }
  await input.fill("a\nb\na\n\nb\nc");
  await expect(warning).toHaveCount(0);
  await expect(output).toHaveCount(0);
  await run.tap();
  await expect(output).toHaveValue(
    "Only in A (1)\na\n\nOnly in B (1)\nc\n\nIn both (1)\nb",
  );
});

test("find the JSON minifier offline and correct a syntax error on a phone", async ({
  page,
  context,
}) => {
  await page.goto((process.env.COULDYA_URL ?? "/") + "#/catalog");
  const search = page.getByRole("searchbox");
  await expect(search).toBeVisible();
  await context.setOffline(true);
  await search.fill("minify json");
  await page.getByRole("link", { name: /JSON minifier/ }).tap();
  const input = page.getByLabel("Input text");
  const output = page.getByLabel("Output");
  const run = page.getByRole("button", { name: "Run utility" });
  await input.fill('["synthetic",]');
  await run.tap();
  await expect(page.getByRole("alert")).toContainText(
    "Invalid JSON. Enter one complete JSON value.",
  );
  await expect(page.getByRole("alert")).not.toContainText("synthetic");
  await expect(output).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Copy output" })).toHaveCount(
    0,
  );
  await input.fill('[ "two  spaces", 1.20e-5, 9007199254740993 ]');
  await expect(output).toHaveCount(0);
  await run.tap();
  await expect(output).toHaveValue('["two  spaces",1.20e-5,9007199254740993]');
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
  await page.getByLabel("Output format").selectOption("webp");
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

test("resize directly from the catalog and edit the shared settings on a second phone", async ({
  page,
  context,
  browser,
}) => {
  const site = process.env.COULDYA_URL ?? "/";
  await page.goto(site + "#/catalog");
  const converter = page.getByRole("link", { name: /Image converter/ });
  await expect(converter).toBeVisible();
  await context.setOffline(true);
  await converter.tap();
  const width = page.getByLabel("Width (px)");
  const height = page.getByLabel("Height (px)");
  const cap = page.getByLabel("Max size (KB)");
  const format = page.getByLabel("Output format");
  const link = page.getByLabel("Recipe link", { exact: true });
  const mode = page.getByRole("combobox", { name: "Dimensions" });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  for (const control of [width, height, cap, format]) {
    await expect(control).toBeInViewport({ ratio: 1 });
    await expect(control).toBeEditable();
  }
  if (process.env.CAPTURE)
    await page.screenshot({ path: "test-results/alpha3-converter.png" });
  await expect(page.getByText("Choose image", { exact: true })).toBeInViewport({
    ratio: 1,
  });
  await expect(page.getByText("Take photo", { exact: true })).toBeInViewport({
    ratio: 1,
  });
  await expect(cap).toHaveValue("");
  await expect(
    page.getByRole("button", { name: /tests passed/ }),
  ).toBeVisible();
  await page.getByText("Try an example").tap();
  await page.getByRole("button", { name: "Load example" }).tap();
  await width.fill("330");
  await expect(link).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Convert image" }),
  ).toBeDisabled();
  await height.fill("410");
  await expect(mode).toHaveValue("pad");
  await cap.fill("60");
  await expect(
    page.getByRole("button", { name: "No matching build report" }),
  ).toBeVisible();
  const shared = await link.inputValue();
  expect(shared).toBe(page.url());
  expect(new URL(shared).hash).toBe("#/image/v2/jpeg/60/auto/330x410/pad");
  const run = page.getByRole("button", { name: "Compress image" });
  await run.tap();
  const output = page.getByAltText("Converted preview");
  await expect(output).toHaveJSProperty("naturalWidth", 330);
  await expect(output).toHaveJSProperty("naturalHeight", 410);
  await cap.fill("50");
  await expect(output).toHaveCount(0);
  await run.tap();
  await expect(page.getByText("Within 50 KB")).toBeVisible();
  await mode.selectOption("original");
  await expect(width).toHaveValue("");
  await expect(height).toHaveValue("");
  await cap.clear();
  await expect(
    page.getByRole("button", { name: /tests passed/ }),
  ).toBeVisible();
  const other = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 320, height: 680 },
  });
  try {
    await other.goto(shared);
    await expect(other.getByLabel("Width (px)")).toHaveValue("330");
    await expect(other.getByLabel("Height (px)")).toHaveValue("410");
    await expect(other.getByLabel("Max size (KB)")).toHaveValue("60");
    await expect(
      other.getByRole("button", { name: "Compress image" }),
    ).toBeDisabled();
    if (process.env.CAPTURE)
      await other.screenshot({
        path: "test-results/alpha3-share.png",
        fullPage: true,
      });
    await other.context().setOffline(true);
    await other.getByLabel("Max size (KB)").fill("42");
    await other.getByLabel("Width (px)").fill("360");
    await other
      .getByRole("combobox", { name: "Dimensions" })
      .selectOption("crop");
    expect(new URL(other.url()).hash).toBe(
      "#/image/v2/jpeg/42/auto/360x410/crop/50/50",
    );
    expect(
      await other.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
    await other.goBack();
    await expect(other).toHaveURL(shared);
    await expect(other.getByLabel("Max size (KB)")).toHaveValue("60");
  } finally {
    await other.close();
  }
});

test("review duplicate lines offline on a phone without changing the list", async ({
  page,
  context,
}) => {
  await page.goto((process.env.COULDYA_URL ?? "/") + "#/catalog");
  const search = page.getByRole("searchbox");
  await expect(search).toBeVisible();
  await context.setOffline(true);
  await search.fill("find duplicates in my roster");
  await page.getByRole("link", { name: /Find duplicate lines/ }).tap();
  await page.getByRole("button", { name: /tests passed/ }).tap();
  await expect(page.getByRole("dialog")).toContainText(
    "Counts empty lines and mixed line endings",
  );
  await page.getByRole("button", { name: "Close test results" }).tap();
  const input = page.getByLabel("Input text");
  const output = page.getByLabel("Output");
  const run = page.getByRole("button", { name: "Run utility" });
  const text = "  Eve\nLee\nLee\n\nEve\neve";
  await input.fill(text);
  await run.tap();
  await expect(output).toHaveValue(
    '"Eve" × 2 · lines 1, 5\n"Lee" × 2 · lines 2, 3',
  );
  await expect(input).toHaveValue(text);
  // Deliver one bulk input event without simulating thousands of line breaks.
  await input.evaluate((el: HTMLTextAreaElement) => {
    el.setRangeText("a\n".repeat(5001), 0, el.value.length);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(input).toHaveValue("a\n".repeat(5001));
  await expect(output).toHaveCount(0);
  await run.tap();
  await expect(page.getByRole("alert")).toContainText("5,000 nonblank lines");
  await expect(output).toHaveCount(0);
  await input.fill("Eve\neve");
  await run.tap();
  await expect(output).toHaveValue("No duplicate lines.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test("convert CSV to JSON offline on a phone and recover from malformed rows", async ({
  page,
  context,
}) => {
  await page.goto(process.env.COULDYA_URL ?? "/");
  const search = page.getByRole("searchbox");
  await expect(search).toBeVisible();
  await context.setOffline(true);
  await search.fill("convert my CSV to JSON");
  await page.getByRole("link", { name: /CSV to JSON/ }).tap();
  const input = page.getByLabel("Input text");
  const output = page.getByLabel("Output");
  const run = page.getByRole("button", { name: "Run utility" });
  await input.fill('id,id\n0042,"A, B"');
  await run.tap();
  await expect(output).toHaveValue('[["id","id"],["0042","A, B"]]');
  for (const [text, reason] of [
    ['id,id\n0042,"private', "Invalid CSV quoting"],
    ["id,id\nprivate", "Uneven CSV rows"],
  ]) {
    await input.fill(text);
    await expect(output).toHaveCount(0);
    await run.tap();
    await expect(page.getByRole("alert")).toContainText(reason);
    await expect(page.getByRole("alert")).not.toContainText("private");
    await expect(page.getByRole("button", { name: "Copy output" })).toHaveCount(
      0,
    );
  }
  await input.fill('"first\nsecond",');
  await run.tap();
  await expect(output).toHaveValue('[["first\\nsecond",""]]');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test("format JSON offline on a phone and recover from syntax and size diagnostics", async ({
  page,
  context,
}) => {
  await page.goto((process.env.COULDYA_URL ?? "/") + "#/catalog");
  const search = page.getByRole("searchbox");
  await expect(search).toBeVisible();
  await context.setOffline(true);
  await search.fill("format JSON");
  await page.getByRole("link", { name: /JSON formatter/ }).tap();
  const input = page.getByLabel("Input text");
  const output = page.getByLabel("Output");
  const run = page.getByRole("button", { name: "Run utility" });
  await input.fill('{"a":1,"a":2}');
  await run.tap();
  await expect(output).toHaveValue('{\n  "a": 1,\n  "a": 2\n}');
  for (const [text, reason] of [
    ['[\n "private" 123]', "line 2, column"],
    [
      "[".repeat(32) + "0,".repeat(3200) + "1" + "]".repeat(32),
      "Formatted JSON exceeds",
    ],
  ]) {
    await input.fill(text);
    await expect(output).toHaveCount(0);
    await run.tap();
    await expect(page.getByRole("alert")).toContainText(reason);
    await expect(page.getByRole("alert")).not.toContainText("private");
    await expect(page.getByRole("button", { name: "Copy output" })).toHaveCount(
      0,
    );
  }
  await input.fill('[ {}, "  ok  " ]');
  await run.tap();
  await expect(output).toHaveValue('[\n  {},\n  "  ok  "\n]');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test("find duplicate JSON keys offline without revealing values in the report", async ({
  page,
  context,
}) => {
  await page.goto((process.env.COULDYA_URL ?? "/") + "#/catalog");
  const search = page.getByRole("searchbox");
  await expect(search).toBeVisible();
  await context.setOffline(true);
  await search.fill("find duplicate JSON keys");
  await page.getByRole("link", { name: /Find duplicate JSON keys/ }).tap();
  const input = page.getByLabel("Input text");
  const output = page.getByLabel("Output");
  const run = page.getByRole("button", { name: "Run utility" });
  await input.fill('{"a":"synthetic",\n  "\\u0061":42}');
  await run.tap();
  await expect(output).toHaveValue('[{"first":"1:2","repeat":"2:3"}]');
  await input.fill('{"a":"synthetic",}');
  await expect(output).toHaveCount(0);
  await run.tap();
  await expect(page.getByRole("alert")).toContainText("Invalid JSON");
  await expect(page.getByRole("alert")).not.toContainText("synthetic");
  await input.fill('[{"a":1},{"a":2}]');
  await run.tap();
  await expect(output).toHaveValue("[]");
});
