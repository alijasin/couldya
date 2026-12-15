import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import type { DiscoveryEntry } from "@couldya/sdk";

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
  const entries: DiscoveryEntry[] = index.tools;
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
    const manifest = await request.get(resolve(entry.manifest, indexURL).href);
    expect(manifest.ok()).toBe(true);
    expect(
      createHash("sha256")
        .update(await manifest.body())
        .digest("hex"),
    ).toBe(entry.manifestSha256);
  }
  expect((await discover(new URL(link("client")))).href).toBe(indexURL.href);
  const json = async (name: string) => (await request.get(link(name))).json();
  const integrity = await json("integrity");
  expect(integrity.algorithm).toBe("SHA-256");
  expect(integrity.manifestSha256).toContain(
    "JSON.stringify(validateTool(tool))",
  );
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
  expect(
    entries.map(({ page: _, manifest: _path, ...metadata }) => metadata),
  ).toEqual(descriptions);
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

test("a fresh client fetches one manifest and verifies it offline before running", async ({
  page,
  context,
  baseURL,
}) => {
  const site = new URL(process.env.COULDYA_URL ?? "/", baseURL);
  const indexURL = new URL("api/v1/discovery.json", site).href;
  const sdkURL = new URL("api/v1/sdk.js", site).href;
  const qualityURL = new URL("api/v1/quality.json", site).href;
  const allowed = new Set([indexURL, sdkURL, qualityURL]);
  const requests: string[] = [];
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (url === site.href)
      return route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Single manifest</title>",
      });
    requests.push(url);
    return allowed.has(url) ? route.continue() : route.abort();
  });
  await page.goto(site.href);
  const index = await page.evaluate(
    async (url) => (await fetch(url)).json(),
    indexURL,
  );
  const matches = (index.tools as DiscoveryEntry[]).filter(
    (entry) =>
      entry.input.type === "text" &&
      entry.description.includes("reading time") &&
      entry.permissions.length === 0,
  );
  expect(matches).toHaveLength(1);
  const [entry] = matches;
  const manifestURL = new URL(entry.manifest, indexURL).href;
  expect(manifestURL).toBe(
    new URL("manifests/" + entry.id + ".json", indexURL).href,
  );
  expect(new URL(index.links.sdk, indexURL).href).toBe(sdkURL);
  expect(new URL(index.links.quality, indexURL).href).toBe(qualityURL);
  allowed.add(manifestURL);
  const client = await page.evaluateHandle(
    async ({ sdkURL, manifestURL, qualityURL }) => {
      const sdk: typeof import("@couldya/sdk") = await import(sdkURL);
      const raw = await (await fetch(manifestURL)).text();
      const evidence = await (await fetch(qualityURL)).json();
      return { sdk, raw, evidence };
    },
    { sdkURL, manifestURL, qualityURL },
  );
  expect(requests).toEqual([indexURL, sdkURL, manifestURL, qualityURL]);
  allowed.clear();
  await context.setOffline(true);
  const workers: string[] = [];
  page.on("worker", (worker) => workers.push(worker.url()));
  const verified = await client.evaluateHandle(
    async ({ sdk, raw, evidence }, { entry, sdkSha256 }) => {
      const tool = await sdk.verifyManifest(entry, raw);
      const catalog = sdk.createCatalog({
        version: 1,
        sdkSha256,
        tools: [tool],
      });
      const report = await catalog.quality(tool, evidence);
      if (report?.manifestSha256 !== entry.manifestSha256)
        throw Error("Missing matching evidence");
      return { sdk, tool };
    },
    { entry, sdkSha256: index.sdkSha256 },
  );
  expect(workers).toHaveLength(0);
  const output = await verified.evaluate(({ sdk, tool }) =>
    sdk.run(tool, { text: "Five words in one sentence." }),
  );
  expect(output).toBe("5 words\nReading time: 1 min");
  expect(requests).toHaveLength(4);
});

test("the bundled catalog opens and runs a utility without a tool-specific request", async ({
  page,
  baseURL,
}) => {
  const site = new URL(process.env.COULDYA_URL ?? "/", baseURL);
  const requests: string[] = [];
  page.on("request", (request) => {
    if (
      ["api/", "tools/"].some((path) =>
        request.url().startsWith(new URL(path, site).href),
      )
    )
      requests.push(request.url());
  });
  await page.goto(site.href + "#/catalog");
  await page.getByRole("link", { name: /Word counter/ }).click();
  await page.getByLabel("Input text").fill("Three sample words");
  await page.getByRole("button", { name: "Run utility" }).click();
  await expect(page.getByLabel("Output")).toHaveValue(
    "3 words\nReading time: 1 min",
  );
  expect(requests).toEqual([]);
});
