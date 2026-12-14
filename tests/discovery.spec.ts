import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import type { describeTool } from "@couldya/sdk";

type Entry = ReturnType<typeof describeTool> & {
  page: string;
  manifestSha256: string;
};

test("discover three tasks from HTML before loading code, then run offline", async ({
  page,
  request,
  context,
  baseURL,
}) => {
  const site = new URL(process.env.COULDYA_URL ?? "/", baseURL);
  const resolve = (path: string, base: URL) => {
    const url = new URL(path, base);
    expect(url.href.startsWith(site.href)).toBe(true);
    return url;
  };
  // Parse inert HTML. Neither the React app nor the example client runs.
  async function discover(url: URL) {
    const response = await request.get(url.href);
    expect(response.ok()).toBe(true);
    const path = await page.evaluate(
      (html) => {
        const template = document.createElement("template");
        template.innerHTML = html;
        return template.content
          .querySelector('link[rel="describedby"][type="application/json"]')
          ?.getAttribute("href");
      },
      await response.text(),
    );
    if (!path) throw Error("Missing discovery link on " + url);
    return resolve(path, url);
  }
  const indexURL = await discover(site);
  const index = await (await request.get(indexURL.href)).json();
  expect(index.version).toBe(1);
  expect(index.execution).toEqual({
    runtime: "browser",
    local: true,
    network: false,
    feeRequired: false,
  });
  const entries: Entry[] = index.tools;
  const select = (query: string, input: "text" | "image") => {
    const matches = entries.filter((entry) => {
      const metadata = (entry.name + " " + entry.description).toLowerCase();
      return (
        entry.input.type === input &&
        !entry.permissions.length &&
        query.split(" ").every((word) => metadata.includes(word))
      );
    });
    expect(matches, query).toHaveLength(1);
    return matches[0];
  };
  const counter = select("reading time", "text");
  const compare = select("shared items", "text");
  const convert = select("convert photo", "image");
  expect(convert.input).toMatchObject({
    mediaTypes: expect.arrayContaining(["image/png"]),
  });
  expect(convert.output).toMatchObject({
    formats: expect.arrayContaining(["webp"]),
  });

  const link = (name: string) => resolve(index.links[name], indexURL).href;
  for (const entry of entries) {
    const url = resolve(entry.page, indexURL);
    expect(url.href).toBe(new URL("tools/" + entry.id + "/", site).href);
    expect((await discover(url)).href).toBe(indexURL.href);
  }
  expect((await discover(new URL(link("client")))).href).toBe(indexURL.href);
  const json = async (name: string) => (await request.get(link(name))).json();
  const schema = await json("schema");
  expect(schema.properties.permissions.maxItems).toBe(0);
  const examples = await json("examples");
  for (const entry of entries) expect(examples[entry.id]).toBeDefined();

  // Only the project's reviewed SDK may be imported. Bind the exact bytes
  // checked here to the browser import, even during a deployment.
  const sdkURL = link("sdk");
  expect(sdkURL).toBe(new URL("api/v1/sdk.js", site).href);
  const bytes = await (await request.get(sdkURL)).body();
  expect(createHash("sha256").update(bytes).digest("hex")).toBe(
    index.sdkSha256,
  );
  const registry = await json("catalog");
  expect(registry.sdkSha256).toBe(index.sdkSha256);
  const evidence = await json("quality");
  await page.route(sdkURL, (route) =>
    route.fulfill({ contentType: "text/javascript", body: bytes }),
  );
  await page.route(site.href, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Fresh client</title>",
    }),
  );
  await page.goto(site.href);
  const client = await page.evaluateHandle(
    async ({ sdkURL, registry }) => {
      const sdk: typeof import("@couldya/sdk") = await import(sdkURL);
      return { sdk, catalog: sdk.createCatalog(registry) };
    },
    { sdkURL, registry },
  );
  await context.setOffline(true);
  const descriptions = await client.evaluate(async ({ sdk, catalog }) =>
    Promise.all(
      catalog.list().map(async (tool) => ({
        ...sdk.describeTool(tool),
        manifestSha256: await sdk.manifestSha256(tool),
      })),
    ),
  );
  expect(entries.map(({ page: _, ...metadata }) => metadata)).toEqual(
    descriptions,
  );
  const output = await client.evaluate(
    async ({ sdk, catalog }, { counter, compare, convert, evidence }) => {
      for (const entry of [counter, compare, convert]) {
        const report = await catalog.quality(catalog.get(entry.id), evidence);
        if (report?.manifestSha256 !== entry.manifestSha256)
          throw Error("Missing matching checks");
      }
      const words = await sdk.run(catalog.get(counter.id), {
        text: "One two three four",
      });
      const groups = await sdk.run(catalog.get(compare.id), {
        text: "oak\nash\n\nash\nelm",
      });
      const image = await sdk.run(catalog.get(convert.id), {
        file: await sdk.sampleImage(),
        format: "webp",
      });
      if (!(image instanceof Blob)) throw Error("Expected an image");
      const bitmap = await createImageBitmap(image);
      return {
        words,
        groups,
        image: [image.type, bitmap.width, bitmap.height],
      };
    },
    { counter, compare, convert, evidence },
  );
  expect(output).toEqual({
    words: "4 words\nReading time: 1 min",
    groups: "Only in A (1)\noak\n\nOnly in B (1)\nelm\n\nIn both (1)\nash",
    image: ["image/webp", 240, 160],
  });
});
