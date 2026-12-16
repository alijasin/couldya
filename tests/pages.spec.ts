import { test, expect } from "@playwright/test";
import type { Tool } from "@couldya/sdk";
import examples from "@couldya/registry/examples" with { type: "json" };

const site = process.env.COULDYA_URL ?? "/";
const canonical = "https://onlyfuncs.com/";

test("the public SDK can reproduce the image example with synthetic input", async ({
  page,
}) => {
  await page.goto(site + "api/v1/example.html");
  const result = await page.evaluate(async () => {
    const url = new URL("./sdk.js", location.href).href;
    const sdk: typeof import("@couldya/sdk") = await import(url);
    const catalog = sdk.createCatalog(
      await (await fetch("./catalog.json")).json(),
    );
    const examples = await (await fetch("./examples.json")).json();
    const file = await sdk.sampleImage();
    const output = await sdk.run(catalog.get("image-converter"), {
      file,
      format: examples["image-converter"].format,
    });
    if (!(output instanceof Blob)) throw Error("Expected an image");
    const image = await createImageBitmap(output);
    return [file.type, output.type, image.width, image.height];
  });
  expect(result).toEqual(["image/png", "image/jpeg", 240, 160]);
});

test.describe("indexable shared pages", () => {
  test.use({ javaScriptEnabled: false });
  test("sitemap covers exactly the shared catalog and HTML includes examples", async ({
    page,
    request,
  }) => {
    await page.goto(site);
    await expect(page).toHaveTitle("OnlyFuncs");
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
      "href",
      canonical,
    );
    const data = await (await request.get(site + "api/v1/catalog.json")).json();
    const tools: Tool[] = data.tools;
    const map = await request.get(site + "sitemap.xml");
    expect(map.ok()).toBe(true);
    const urls = await page.evaluate(
      (xml) => {
        const doc = new DOMParser().parseFromString(xml, "application/xml");
        return [...doc.querySelectorAll("urlset > url > loc")].map(
          (node) => node.textContent,
        );
      },
      await map.text(),
    );
    const index = await request.get(site + "api/v1/discovery.json");
    const discovery = await index.json();
    const tasks: import("@couldya/sdk").TaskPage[] = await (
      await request.get(new URL(discovery.links.tasks, index.url()).href)
    ).json();
    expect(urls).toEqual([
      ...tools.map((tool) => canonical + "tools/" + tool.id + "/"),
      ...tasks.map((t) => canonical + t.path),
    ]);
    expect(tasks.length).toBeGreaterThanOrEqual(3);
    for (const task of tasks) {
      await page.goto(site);
      const link = page.getByRole("link", { name: task.title, exact: true });
      await expect(link).toHaveAttribute("href", "./" + task.path);
      await link.click();
      await expect(page.locator("h1")).toHaveText(task.title);
      await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
        "href",
        canonical + task.path,
      );
      await expect(page.locator("meta[name=description]")).toHaveAttribute(
        "content",
        task.summary,
      );
      await expect(page.locator("ol li")).toHaveText(task.steps);
      await expect(
        page.locator("meta[http-equiv=Content-Security-Policy]"),
      ).toHaveAttribute("content", /connect-src 'none'/);
    }
    await page.goto(site);
    await expect(
      page.getByRole("link", { name: "Connect an agent" }),
    ).toBeVisible();
    for (const tool of tools) {
      await expect(
        page.getByRole("link", { name: tool.name, exact: true }),
      ).toHaveAttribute("href", "./tools/" + tool.id + "/");
    }
    for (const tool of tools) {
      const path = "tools/" + tool.id + "/";
      const response = await page.goto(site + path);
      expect(response?.ok()).toBe(true);
      await expect(page).toHaveTitle(tool.name + " · OnlyFuncs");
      await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
        "href",
        canonical + path,
      );
      await expect(page.locator("meta[name=description]")).toHaveAttribute(
        "content",
        tool.description,
      );
      await expect(
        page.locator("meta[http-equiv=Content-Security-Policy]"),
      ).toHaveAttribute("content", /connect-src 'none'/);
      await expect(page.locator("h1")).toHaveText(tool.name);
      await expect(page.locator("pre")).toHaveCount(2);
      await expect(page.getByText("Expected output")).toBeVisible();
    }
  });
});

for (const id of Object.keys(examples)) {
  test(
    "load and run the public example offline for " + id,
    async ({ page, context, request }) => {
      const examples = await (
        await request.get(site + "api/v1/examples.json")
      ).json();
      const example = examples[id];
      await page.goto(site + "tools/" + id + "/");
      await expect(page.getByText("Works in airplane mode")).toBeVisible();
      await context.setOffline(true);
      await page.getByText("Try an example").click();
      await page.getByRole("button", { name: "Load example" }).click();
      if (example.values) {
        const output = page.getByLabel("Output", { exact: true });
        await expect(output).toHaveCount(0);
        await page.getByRole("button", { name: "Run function" }).click();
        await expect(output).toHaveValue(example.expected);
      } else if (example.text) {
        await expect(page.getByLabel("Input text")).toHaveValue(example.text);
        await expect(page.getByLabel("Output")).toHaveCount(0);
        await page.getByRole("button", { name: "Run utility" }).click();
        await expect(page.getByLabel("Output")).toHaveValue(example.expected);
      } else {
        await expect(page.getByLabel("Output format")).toHaveValue("jpeg");
        await expect(page.getByAltText("Converted preview")).toHaveCount(0);
        await page.getByRole("button", { name: "Convert image" }).click();
        const preview = page.getByAltText("Converted preview");
        await expect(preview).toHaveJSProperty("naturalWidth", 240);
        const corner = await preview.evaluate((image: HTMLImageElement) => {
          const ctx = new OffscreenCanvas(240, 160).getContext("2d")!;
          ctx.drawImage(image, 0, 0);
          return [...ctx.getImageData(0, 0, 1, 1).data];
        });
        expect(corner).toEqual([255, 255, 255, 255]);
      }
      await page.getByText("Back to catalog").click();
      const base = new URL(site, page.url());
      await expect(page).toHaveURL(new URL("#/catalog", base).href);
      const word = page.getByRole("link", { name: /Word counter/ });
      await expect(word).toHaveAttribute("href", /\/tools\/word-counter\/$/);
      await word.click();
      await expect(
        page.getByRole("heading", { name: "Word counter" }),
      ).toBeVisible();
      await expect(page).toHaveURL(/\/#\/catalog\/word-counter$/);
      await page.goBack();
      await expect(word).toBeVisible();
      await page.goBack();
      if (id === "image-converter") {
        await expect(page.getByLabel("Output format")).toHaveValue("jpeg");
        await page.goBack();
      }
      await expect(page).toHaveURL(new URL("tools/" + id + "/", base).href);
      await expect(page.getByText("Try an example")).toBeVisible();
    },
  );
}
