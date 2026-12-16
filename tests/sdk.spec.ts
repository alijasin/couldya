import { expect, test } from "@playwright/test";

import { getDiagnosticDetails } from "@couldya/sdk/diagnostics";
const api = (process.env.COULDYA_URL ?? "/") + "api/v1/";

test("the plain HTML client runs every shared text example offline", async ({
  page,
  context,
  request,
}) => {
  const schema = await (await request.get(api + "package.schema.json")).json();
  expect(schema.properties.permissions.maxItems).toBe(0);
  const registry = await (await request.get(api + "catalog.json")).json();
  expect(registry.version).toBe(1);
  const examples = await (await request.get(api + "examples.json")).json();
  const tools: import("@couldya/sdk").Tool[] = registry.tools;
  const ids = tools
    .filter((t) => ["text", "script"].includes(t.recipe.kind))
    .map((t) => t.id);
  expect(ids).toEqual(
    expect.arrayContaining(["compare-lists", "word-counter", "json-minifier"]),
  );
  const requests: string[] = [];
  page.on("request", (req) => {
    if (req.url().startsWith("http")) requests.push(req.url());
  });
  await page.goto(api + "example.html");
  const picker = page.getByRole("combobox");
  const input = page.getByRole("textbox");
  const output = page.getByRole("status");
  const run = page.getByRole("button", { name: "Run locally" });
  await expect(run).toBeEnabled();
  const base = new URL(".", page.url());
  expect(requests.sort()).toEqual(
    ["catalog.json", "example.html", "examples.json", "sdk.js"].map(
      (file) => new URL(file, base).href,
    ),
  );
  requests.length = 0;
  await context.setOffline(true);
  await expect(picker.getByRole("option")).toHaveCount(ids.length);
  for (const id of ids) {
    await picker.selectOption(id);
    await expect(input).toHaveValue(examples[id].text);
    await expect(output).toBeEmpty();
    await run.press("Enter");
    await expect(output).toHaveJSProperty("textContent", examples[id].expected);
  }
  await input.fill("Test another client");
  await expect(output).toBeEmpty();
  expect(requests).toEqual([]);
});

test("missing examples leave the SDK client usable with a blank input", async ({
  page,
}) => {
  await page.route("**/examples.json", (route) => route.abort());
  await page.goto(api + "example.html");
  await page.getByRole("combobox").selectOption("word-counter");
  const input = page.getByRole("textbox");
  await expect(input).toHaveValue("");
  await input.fill("Test another client");
  await page.getByRole("button", { name: "Run locally" }).click();
  await expect(page.getByRole("status")).toContainText("3 words");
});

test.describe("phone SDK example", () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 360, height: 800 },
  });
  test("keeps separate edits and cancels outdated runs offline", async ({
    page,
    context,
  }) => {
    await page.goto(api + "example.html");
    const picker = page.getByRole("combobox");
    const input = page.getByRole("textbox");
    const run = page.getByRole("button", { name: "Run locally" });
    const output = page.getByRole("status");
    await expect(run).toBeEnabled();
    await context.setOffline(true);
    await picker.selectOption("json-minifier");
    const draft = JSON.stringify("<b>" + "x".repeat(120) + "</b>");
    await input.fill(draft);
    await run.tap();
    await expect(output).toHaveText(draft);
    await expect(output.locator("b")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(360);

    // Change tools within the same event turn, before the worker can answer.
    await page.evaluate(() => {
      document.querySelector("button")!.click();
      const select = document.querySelector("select")!;
      select.value = "word-counter";
      select.dispatchEvent(new Event("change"));
    });
    await expect(output).toBeEmpty();
    await input.fill("Test another client");
    await run.tap();
    await expect(output).toContainText("3 words");
    await input.fill("");
    await expect(output).toBeEmpty();
    await picker.selectOption("json-minifier");
    await expect(input).toHaveValue(draft);
    await input.fill('[\n  "synthetic"  123]');
    await run.tap();
    const alert = page.getByRole("alert");
    await expect(alert).toContainText("line 2, column");
    await expect(alert).not.toContainText("synthetic");
    await expect(output).toBeEmpty();
    await input.fill('"Invalid JSON. Enter one complete JSON value."');
    await expect(alert).toHaveCount(0);
    await run.tap();
    await expect(output).toHaveText(
      '"Invalid JSON. Enter one complete JSON value."',
    );
    await picker.selectOption("word-counter");
    await expect(input).toHaveValue("");
  });
});

test("the standalone SDK validates inputs, isolates storage and cancels execution", async ({
  page,
}) => {
  await page.goto(api + "example.html");
  const results = await page.evaluate(async () => {
    const url = new URL("./sdk.js", location.href).href;
    const sdk: typeof import("@couldya/sdk") = await import(url);
    const data = await (await fetch("./catalog.json")).json();
    const catalog = sdk.createCatalog(data, { storage: () => sessionStorage });
    const tool = sdk.validateTool({
      schema: 1,
      id: "sort",
      version: "1.0.0",
      permissions: [],
      name: "Sort",
      description: "Sort lines",
      recipe: { kind: "text", steps: ["sort"] },
    });
    catalog.publishLocal(tool);
    const sorted = await sdk.run(catalog.get("sort"), { text: "z\na" });
    const errors: string[] = [];
    const controller = new AbortController();
    const pending = sdk.run(
      catalog.get("word-counter"),
      { text: "hello" },
      { signal: controller.signal },
    );
    controller.abort();
    try {
      await pending;
    } catch (e) {
      errors.push((e as Error).name);
    }
    for (const action of [
      () => catalog.publishLocal(catalog.get("word-counter")),
      () => catalog.publishLocal(tool),
      () => sdk.run(tool, { file: new File([], "bad") }),
      () =>
        sdk.run(catalog.get("image-converter"), {
          file: new File([], "image"),
          quality: 120,
        }),
      () => sdk.createCatalog({ ...data, tools: [tool, tool] }),
      () => sdk.createCatalog({ ...data, version: 2 }),
    ]) {
      try {
        await action();
      } catch (e) {
        errors.push((e as Error).message);
      }
    }
    catalog.removeLocal(tool);
    return { sorted, errors, remaining: catalog.listLocal().length };
  });
  expect(results.sorted).toBe("a\nz");
  expect(results.remaining).toBe(0);
  expect(results.errors).toEqual([
    "AbortError",
    expect.stringContaining("shared utility"),
    expect.stringContaining("catalog changed"),
    expect.stringContaining("text"),
    expect.stringContaining("Quality"),
    expect.stringContaining("Duplicate"),
    expect.stringContaining("v1 catalog"),
  ]);
});

test("Node and public browser SDK classify declared messages without exposing parser text", async ({
  page,
  request,
}) => {
  const tool: import("@couldya/sdk").Tool = await (
    await request.get(api + "manifests/json-minifier.json")
  ).json();
  const message = "Invalid JSON. Enter one complete JSON value.";
  const cases = [
    { input: "[\n 1 2]", result: message },
    { input: '["private-example",]', result: message },
    { input: "[", result: message },
    { input: JSON.stringify(message), result: JSON.stringify(message) },
    { input: "{", result: message + " " },
  ];
  const expected = [
    { message, syntax: "json", line: 2, column: 4 },
    { message, syntax: "json" },
    { message, syntax: "json", atEnd: true },
    null,
    null,
  ];
  expect(
    cases.map(({ result, input }) => getDiagnosticDetails(tool, result, input)),
  ).toEqual(expected);
  await page.goto(api + "example.html");
  const actual = await page.evaluate(
    async ({ tool, cases }) => {
      const sdk: typeof import("@couldya/sdk") = await import(
        new URL("./sdk.js", location.href).href
      );
      return cases.map(({ result, input }) =>
        sdk.getDiagnosticDetails(tool, result, input),
      );
    },
    { tool, cases },
  );
  expect(actual).toEqual(expected);
});

test("public SDK can pretty print and minify offline without changing JSON tokens", async ({
  page,
  context,
}) => {
  await page.goto(api + "example.html");
  const tools = await page.evaluateHandle(async () => {
    const sdk: typeof import("@couldya/sdk") = await import(
      new URL("./sdk.js", location.href).href
    );
    const catalog = sdk.createCatalog(
      await (await fetch("./catalog.json")).json(),
    );
    function find(query: string) {
      const { matches } = catalog.searchTasks({ query });
      if (matches.length !== 1) throw Error("Expected one match for " + query);
      return matches[0];
    }
    return {
      sdk,
      formatter: find("pretty print JSON"),
      minifier: find("minify JSON"),
    };
  });
  await context.setOffline(true);
  const original =
    '{"z":9007199254740993,"z":1.20e+03,"a":["\\u0061","a  b","\\"[]{}:,",{},[]]}';
  const result = await tools.evaluate(
    async ({ sdk, formatter, minifier }, text) => {
      const pretty = await sdk.run(formatter, { text });
      if (typeof pretty !== "string") throw Error("Expected formatted text");
      return {
        pretty,
        again: await sdk.run(formatter, { text: pretty }),
        compact: await sdk.run(minifier, { text: pretty }),
      };
    },
    original,
  );
  expect(result.pretty).toContain(
    '\n  "z": 9007199254740993,\n  "z": 1.20e+03,',
  );
  expect(result.again).toBe(result.pretty);
  expect(result.compact).toBe(original);
});
