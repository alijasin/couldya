import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("download, upload, publish, and convert a real PNG offline", async ({
  page,
  context,
}, info) => {
  await page.goto("/");
  if (process.env.CAPTURE)
    await page.screenshot({ path: "test-results/publisher.png" });
  const dl = page.waitForEvent("download");
  await page.getByLabel("Download Image converter").click();
  const file = info.outputPath("image-converter.couldya.json");
  await (await dl).saveAs(file);
  await page.locator("input[type=file]").setInputFiles(file);
  await expect(page.getByText("No extra permissions")).toBeVisible();
  await page.getByRole("button", { name: "Open in catalog" }).click();
  await expect(page).toHaveURL(/catalog\/image-converter/);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Image converter" }),
  ).toBeVisible();
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 7;
    c.height = 3;
    return c.toDataURL().split(",")[1];
  });
  await context.setOffline(true);
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "photo.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
  await page.getByRole("combobox").selectOption("jpeg");
  await page.getByText("Convert image").click();
  const preview = page.getByAltText("Converted preview");
  await expect(preview).toHaveJSProperty("naturalWidth", 7);
  await expect(preview).toHaveJSProperty("naturalHeight", 3);
  const saved = page.waitForEvent("download");
  await page.getByRole("link", { name: /Download JPEG/ }).click();
  const jpg = await saved;
  expect(jpg.suggestedFilename()).toBe("photo.jpeg");
  expect((await readFile(await jpg.path())).subarray(0, 3)).toEqual(
    Buffer.from([255, 216, 255]),
  );
  await page.getByRole("combobox").selectOption("png");
  await expect(preview).toHaveCount(0);
  for (const format of ["png", "webp"]) {
    await page.getByRole("combobox").selectOption(format);
    await page.getByText("Convert image").click();
    await expect(
      page.getByRole("link", { name: "Download " + format.toUpperCase() }),
    ).toBeVisible();
    await expect(preview).toHaveJSProperty("naturalHeight", 3);
  }
});
test("starter can be published, changed and exported without affecting shared packages", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Text cleaner", { exact: true }).click();
  await page.getByText("Publish locally").click();
  await expect(page.getByText("Published locally")).toBeVisible();
  const dl = page.waitForEvent("download");
  await page.getByText("Download package").click();
  const tool = JSON.parse(await readFile(await (await dl).path(), "utf8"));
  await page.getByRole("link", { name: "Publisher" }).click();
  const upload = async (id: string) =>
    page
      .locator("input[type=file]")
      .setInputFiles({
        name: "tool.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify({ ...tool, id, version: "1.0.1" })),
      });
  await upload("image-converter");
  await expect(page.getByText("Reserved ID", { exact: true })).toBeDisabled();
  await page.getByText("Choose another package").click();
  await upload(tool.id);
  await page.getByText("Replace local utility").click();
  await expect(page.getByText("Published locally")).toBeVisible();
  await expect(page.getByText(/Valid manifest · v1.0.1/)).toBeVisible();
});
test("phone width: reject permissions and publish a new recipe by dropping it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  if (process.env.CAPTURE)
    await page.screenshot({ path: "test-results/phone.png", fullPage: true });
  const tool = {
    schema: 1,
    name: "Line sorter",
    description: "Sort and capitalize lines",
    version: "1.0.0",
    permissions: [],
    id: "line-sorter",
    recipe: { kind: "text", steps: ["uppercase", "sort"] },
  };
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "bad.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({ ...tool, permissions: ["network"] }),
      ),
    });
  await expect(page.getByRole("alert")).toContainText("No extra permissions");
  await page.locator(".zone").evaluate((el, tool) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(
      new File([JSON.stringify(tool)], "sort.couldya.json"),
    );
    el.dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer }));
  }, tool);
  await page.getByLabel("Input text").fill("orange\napple");
  await page.getByText("Run utility").click();
  await expect(page.getByLabel("Output")).toHaveValue("APPLE\nORANGE");
  await page.getByText("Publish locally").click();
  await expect(page.getByText("Published locally")).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Line sorter" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  page.on("dialog", (d) => d.accept());
  await page.getByText("Remove utility").click();
  await expect(page.getByText("Line sorter")).toHaveCount(0);
});
