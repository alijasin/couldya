import { expect, test } from "@playwright/test";

const api = (process.env.COULDYA_URL ?? "/") + "api/v1/";

test("the public catalog and schema work with a plain HTML client offline", async ({
  page,
  context,
  request,
}) => {
  const schema = await (await request.get(api + "package.schema.json")).json();
  expect(schema.properties.permissions.maxItems).toBe(0);
  const registry = await (await request.get(api + "catalog.json")).json();
  expect(registry.version).toBe(1);
  expect(registry.tools.map((tool: { id: string }) => tool.id)).toContain(
    "word-counter",
  );
  await page.goto(api + "example.html");
  const run = page.getByRole("button", { name: "Run locally" });
  await expect(run).toBeEnabled();
  await context.setOffline(true);
  await page.getByRole("combobox").selectOption("compare-lists");
  await run.click();
  await expect(page.getByRole("status")).toHaveText(
    "Only in A (1)\npear\n\nOnly in B (1)\nplum\n\nIn both (1)\napple",
  );
  await page.getByRole("combobox").selectOption("word-counter");
  await page.getByRole("textbox").fill("Test another client");
  await run.click();
  await expect(page.getByRole("status")).toContainText("3 words");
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
