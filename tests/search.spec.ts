import { expect, test } from "@playwright/test";
import type { DiscoveryEntry } from "@couldya/sdk";

const site = process.env.COULDYA_URL ?? "/";

test("standalone SDK searches metadata and includes local text recipes", async ({
  page,
}) => {
  await page.goto(site + "api/v1/example.html");
  const found = await page.evaluate(async () => {
    const url = new URL("./sdk.js", location.href).href;
    const sdk: typeof import("@couldya/sdk") = await import(url);
    const data = await (await fetch("./catalog.json")).json();
    const index: {
      tools: DiscoveryEntry[];
      listings: import("@couldya/sdk").Listing[];
    } = await (await fetch("./discovery.json")).json();
    const catalog = sdk.createCatalog(data, { storage: () => sessionStorage });
    const tasks = [
      "JSON to CSV",
      "convert my JSON to CSV",
      "convert CSV into JSON",
      "JSON CSV",
      "pretty-print JSON",
      "make my JSON readable",
      "beautify JSON",
      "compact JSON",
      "readable",
      "compact JSON with comments",
    ].map((query) => ({
      discovery: sdk
        .searchTasks(index.tools, query, index.listings)
        .matches.map((t) => t.id),
      catalog: catalog.searchTasks({ query }).matches.map((t) => t.id),
    }));
    const parity = [
      "minify JSON",
      "convert CSV to JSON",
      "json",
      "TIME\tword-counter",
      ".*",
      " ",
      "find duplicate JSON keys",
      "find duplicate lines",
      "split teams",
    ].map((query) => ({
      discovery: sdk
        .searchMetadata(index.tools, query, index.listings)
        .map((entry) => entry.id),
      catalog: catalog.search({ query }).map((tool) => tool.id),
    }));
    const local = sdk.validateTool({
      schema: 1,
      id: "local-sort",
      version: "1.0.0",
      name: "Alphabetize",
      description: "Order rows",
      permissions: [],
      recipe: { kind: "text", steps: ["sort"] },
    });
    catalog.publishLocal(local);
    const ids = (options: import("@couldya/sdk").CatalogSearch) =>
      catalog.search(options).map((tool) => tool.id);
    const results = {
      parity,
      tasks,
      legacy: catalog.search({ query: "JSON to CSV" }).map((t) => t.id),
      local: ids({ query: "  ROWS\tlocal-sort  alphabet", input: "text" }),
      script: ids({ query: "TIME word-counter", input: "text" }),
      image: ids({ query: "png", input: "image" }),
      mismatch: ids({ query: "word-counter", input: "image" }),
      sourceOnly: ids({ query: "inWord" }),
      literal: ids({ query: ".*" }),
      unfiltered: ids({ query: "  " }),
      all: catalog.list().map((tool) => tool.id),
    };
    catalog.removeLocal(local);
    return { ...results, removed: ids({ query: "local-sort" }) };
  });
  expect(found.legacy).toEqual(["csv-to-json"]);
  expect(found.tasks.map((d) => d.discovery)).toEqual([
    [],
    [],
    ["csv-to-json"],
    ["csv-to-json"],
    ["json-formatter"],
    ["json-formatter"],
    ["json-formatter"],
    ["json-minifier"],
    [],
    [],
  ]);
  for (const { discovery, catalog } of [...found.parity, ...found.tasks])
    expect(discovery).toEqual(catalog);
  expect(found.parity[0].discovery).toEqual(["json-minifier"]);
  expect(found.parity[1].discovery).toEqual(["csv-to-json"]);
  expect(found.parity[2].discovery).toEqual(
    expect.arrayContaining(["csv-to-json", "json-minifier"]),
  );
  expect(found.parity.at(-3)?.discovery).toEqual(["duplicate-json-keys"]);
  expect(found.parity.at(-2)?.discovery).toEqual(["duplicate-lines"]);
  expect(found.parity.at(-1)?.discovery).toEqual(["volunteer-groups"]);
  expect(found.local).toEqual(["local-sort"]);
  expect(found.script).toEqual(["word-counter"]);
  expect(found.image).toContain("image-converter");
  expect(found.mismatch).toEqual([]);
  expect(found.sourceOnly).toEqual([]);
  expect(found.literal).toEqual([]);
  expect(found.unfiltered).toEqual(found.all);
  expect(found.removed).toEqual([]);
});

test("keyboard filters work offline and leave direct utility links accessible", async ({
  page,
  context,
}) => {
  await page.goto(site + "#/catalog");
  const search = page.getByRole("searchbox", { name: "Search utilities" });
  await expect(search).toBeVisible();
  await context.setOffline(true);
  await search.fill("reading time");
  await expect(page.getByRole("link", { name: /Word counter/ })).toBeVisible();
  await search.press("Tab");
  await expect(page.getByRole("radio", { name: "All inputs" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Text" })).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("status")).toHaveText("No matching utilities");
  await expect(page.getByRole("link", { name: /Word counter/ })).toHaveCount(0);
  await page.evaluate(() => {
    location.hash = "/catalog/word-counter";
  });
  await expect(
    page.getByRole("heading", { name: "Word counter" }),
  ).toBeVisible();
  await page.getByText("Back to catalog").click();
  await expect(search).toHaveValue("reading time");
  await expect(page.getByRole("radio", { name: "Image" })).toBeChecked();
  await page.getByRole("button", { name: "Clear filters" }).press("Enter");
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");
  await expect(page.getByRole("radio", { name: "All inputs" })).toBeChecked();
  await expect(page.getByRole("link", { name: /Word counter/ })).toBeVisible();
});

test.describe("phone catalog", () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 360, height: 800 },
  });
  test("find a newly published local utility while offline", async ({
    page,
    context,
  }) => {
    await page.goto(site + "#/catalog");
    const image = page.getByRole("radio", { name: "Image" });
    await expect(image).toBeVisible();
    await context.setOffline(true);
    await image.tap();
    await expect(
      page.getByRole("link", { name: /Image converter/ }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /Compare lists/ })).toHaveCount(
      0,
    );
    await page.getByRole("link", { name: "Add package" }).tap();
    await page.getByText("Text cleaner", { exact: true }).tap();
    await page.getByRole("button", { name: "Publish locally" }).tap();
    await expect(
      page.getByRole("heading", { name: "Text cleaner" }),
    ).toBeVisible();
    await page.getByText("Back to catalog").tap();
    await page.getByRole("radio", { name: "Text" }).tap();
    await page.getByRole("searchbox").fill("trim lines");
    await expect(page.getByRole("status")).toHaveText("1 utility");
    await expect(
      page.getByRole("link", { name: /Text cleaner/ }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(360);
    expect(
      await page.evaluate(() => JSON.stringify(localStorage)),
    ).not.toContain("trim lines");
    expect(page.url()).toMatch(/#\/catalog$/);
    await page.getByRole("button", { name: "Clear filters" }).tap();
    await expect(image).not.toBeChecked();
    await expect(
      page.getByRole("link", { name: /Compare lists/ }),
    ).toBeVisible();
  });
});

test("mobile task search explains suggestions offline without changing the preset", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(site + "#/catalog");
  const box = page.getByRole("searchbox");
  await expect(box).toBeVisible();
  await context.setOffline(true);
  await box.fill("make a picture 300x300");
  await expect(page.getByRole("note")).toContainText("300 × 300 px");
  await page.getByRole("radio", { name: "Text" }).click();
  await expect(page.getByRole("status")).toHaveText("No matching utilities");
  await page.getByRole("radio", { name: "All inputs" }).click();
  await page.getByRole("link", { name: /Image converter/ }).click();
  await expect(page.getByLabel("Width (px)")).toHaveValue("");
  await page.getByText("Back to catalog").click();
  for (const [query, title] of [
    ["list differences", "Compare lists"],
    ["split into teams", "Volunteer groups"],
  ]) {
    await box.fill(query);
    await expect(
      page.getByRole("link", { name: new RegExp(title) }),
    ).toBeVisible();
    await expect(page.getByRole("note")).toBeVisible();
  }
  await box.fill("split into teams randomly");
  await expect(page.getByRole("status")).toHaveText("No matching utilities");
  await expect(page.getByRole("note")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});
