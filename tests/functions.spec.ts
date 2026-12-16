import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import base from "../registry/examples/label-planner.couldya.json" with { type: "json" };
import { createFunction, parseFunction } from "@couldya/sdk/functions";
import { manifestSha256 } from "@couldya/sdk/catalog";

const site = process.env.COULDYA_URL ?? "/";
const starter = createFunction(base);
const secret = "SYNTHETIC_KEEP_LOCAL";

test("phone edits, checks and shares a portable function without sharing the form", async ({
  page,
  context,
  browser,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(site);
  if (process.env.CAPTURE)
    await page.screenshot({
      path: "test-results/function-home.png",
      fullPage: true,
    });
  await page.getByRole("button", { name: /Build a function/ }).click();
  await expect(
    page.getByRole("heading", { name: "Label sheet planner", level: 1 }),
  ).toBeVisible();
  await context.setOffline(true);
  if (process.env.CAPTURE)
    await page.screenshot({
      path: "test-results/function-phone.png",
      fullPage: true,
    });
  await page.getByLabel("Project name").fill(secret);
  const number = page.getByRole("spinbutton");
  await number.fill("49");
  await page.getByLabel("Labels per sheet").selectOption("24");
  await page.getByLabel("Include a spare sheet").check();
  await page.getByLabel("Compare with my expected output").check();
  await page
    .getByRole("textbox", { name: "Expected output", exact: true })
    .fill(secret + "\nSheets: 4\nUnused labels: 47");
  const run = page.getByRole("button", { name: "Run function" });
  await run.click();
  const output = page.getByLabel("Output", { exact: true });
  await expect(output).toHaveValue(secret + "\nSheets: 4\nUnused labels: 47");
  await expect(page.getByText("Exact match")).toBeVisible();
  await number.fill("0");
  await expect(output).toHaveCount(0);
  await run.click();
  await expect(page.getByRole("alert")).toContainText("count");
  await number.fill("10");
  await run.click();
  await expect(page.getByText("Output differs")).toBeVisible();
  await page.getByRole("button", { name: "Check examples" }).click();
  await expect(page.getByText("2 of 2 matched")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Author examples on this device" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Unlisted · No build report" })
    .click();
  const report = page.getByRole("dialog", { name: "OnlyFuncs test results" });
  await expect(report).toContainText("results stay local");
  await expect(report.getByRole("listitem")).toHaveCount(0);
  await report.getByRole("button", { name: "Close test results" }).click();
  await expect(page.getByLabel("Project name")).toHaveValue(secret);
  await page.getByRole("button", { name: "Copy function link" }).click();
  const url = await page.getByLabel("Function link").inputValue();
  expect(new URL(url).hash).toBe(starter.hash);
  expect(parseFunction(new URL(url).hash)).toEqual(starter.tool);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  const saved = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download package" }).click();
  expect(
    JSON.parse(await readFile(await (await saved).path(), "utf8")),
  ).toEqual(starter.tool);

  const other = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 320, height: 700 },
  });
  try {
    await other.goto(url);
    await expect(other.getByLabel("Project name")).toHaveValue("");
    await expect(other.getByLabel("Output", { exact: true })).toHaveCount(0);
    await other.context().setOffline(true);
    await other.getByRole("button", { name: "Edit package" }).tap();
    const editor = other.getByLabel("Package JSON");
    const next = JSON.parse(await editor.inputValue());
    next.recipe.source = "return 'different';";
    await editor.fill(JSON.stringify(next));
    await expect(
      other.getByRole("button", { name: "Copy function link" }),
    ).toBeDisabled();
    await other.getByRole("button", { name: "Preview changes" }).tap();
    await other.getByRole("button", { name: "Check examples" }).tap();
    await expect(other.getByText("0 of 2 matched")).toBeVisible();
    await other.getByRole("button", { name: "Publish locally" }).tap();
    await other.getByText("Back to catalog").tap();
    await other.getByRole("radio", { name: "Form" }).tap();
    await expect(
      other.getByRole("link", { name: /Label sheet planner/ }),
    ).toBeVisible();
    await expect(other.getByRole("link", { name: /Word counter/ })).toHaveCount(
      0,
    );
    expect(
      await other.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
  } finally {
    await other.close();
  }
});

test("shared function is inert until explicit run and treats input, labels and output as data", async ({
  page,
  context,
}) => {
  let workers = 0;
  page.on("worker", () => workers++);
  const html = "<b>Sample</b>";
  const fn = createFunction({
    ...base,
    recipe: {
      kind: "function",
      source:
        "return [typeof fetch,typeof document,typeof process,typeof localStorage,values.name].join('|');",
      fields: [{ key: "name", type: "text", label: html }],
      examples: [{ name: "One", values: { name: "abc" }, expected: "unused" }],
    },
  });
  await page.goto(site + fn.hash);
  await expect(page.getByLabel(html)).toBeVisible();
  await expect(page.locator("b")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Unlisted · No build report" }),
  ).toBeVisible();
  expect(workers).toBe(0);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith("http")) requests.push(r.url());
  });
  await context.setOffline(true);
  const input = "');return 'no';// ♥ " + html;
  await page.getByLabel(html).fill(input);
  await page.getByRole("button", { name: "Run function" }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveValue(
    "undefined|".repeat(4) + input,
  );
  expect(workers).toBe(1);
  expect(requests).toEqual([]);
  await page.evaluate(() => (location.hash = "#/function/v1/invalid"));
  await expect(page.getByRole("alert")).toContainText("Invalid");
  await expect(page.getByRole("button", { name: "Run function" })).toHaveCount(
    0,
  );
});

test("standalone SDK checks independent fixtures with exact provenance and enforces limits", async ({
  page,
  context,
}) => {
  await page.goto(site + "api/v1/example.html");
  await expect(page.getByRole("button", { name: "Run locally" })).toBeEnabled();
  await context.setOffline(true);
  const result = await page.evaluate(
    async ({ hash, secret }) => {
      const sdk: typeof import("@couldya/sdk") = await import(
        new URL("sdk.js", location.href).href
      );
      const tool = sdk.parseFunction(hash);
      const values = { project: secret, count: 37, layout: "12", extra: true };
      const report = await sdk.checkFunction(tool, [
        {
          name: "independent",
          values,
          expected: secret + "\nSheets: 5\nUnused labels: 23",
        },
        { name: "negative", values, expected: "wrong" },
      ]);
      const failures = [];
      for (const source of [
        "throw Error(values.project)",
        "return values;",
        "return 'x'.repeat(200001)",
        "while(true){}",
      ]) {
        try {
          await sdk.run(
            { ...tool, recipe: { ...tool.recipe, source } },
            { values },
          );
        } catch (e) {
          failures.push((e as Error).message);
        }
      }
      const controller = new AbortController();
      const pending = sdk.checkFunction(tool, undefined, {
        signal: controller.signal,
      });
      controller.abort();
      const cancelled = await pending.then(
        () => false,
        () => true,
      );
      return { report, failures, cancelled, runner: sdk.runnerBuild };
    },
    { hash: starter.hash, secret },
  );
  expect(result.report).toMatchObject({
    scope: "local",
    origin: "caller",
    manifestSha256: await manifestSha256(starter.tool),
    runnerBuild: result.runner,
    checks: [{ passed: true }, { passed: false }],
  });
  expect(JSON.stringify(result)).not.toContain(secret);
  expect(result.failures).toEqual([
    expect.stringMatching(/Script failed/),
    expect.stringMatching(/plain text/),
    expect.stringMatching(/exceeds/),
    expect.stringMatching(/Time limit/),
  ]);
  expect(result.cancelled).toBe(true);
});

test("listing opt-in stays separate from unlisted previews, form values and edits", async ({
  page,
  context,
  request,
}) => {
  const id = "volunteer-groups";
  const pkg = await (
    await request.get(site + "api/v1/manifests/" + id + ".json")
  ).json();
  const pin = await manifestSha256(pkg);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(site + "tools/" + id + "/");
  await expect(page.getByText(/By OnlyFuncs agent trial/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "5 build tests passed" }),
  ).toBeVisible();
  await page.getByLabel(/Volunteer names/).fill(secret);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith("http")) requests.push(r.url());
  });
  await context.setOffline(true);
  await page.getByRole("button", { name: "Copy function link" }).click();
  const base = new URL("../../", page.url());
  await expect(page.getByLabel("Function link")).toHaveValue(
    new URL("tools/" + id + "/", base).href,
  );
  await page.getByRole("button", { name: "Edit package" }).click();
  await page
    .getByLabel("Package JSON")
    .fill(JSON.stringify({ ...pkg, id: "new-groups" }));
  await page.getByRole("button", { name: "Preview changes" }).click();
  await page.getByText("Request a public listing").click();
  await expect(page.getByText(new RegExp(pin))).toBeVisible();
  const guide = page.getByRole("link", { name: /submission steps/ });
  await expect(guide).toHaveCount(0);
  await page.getByLabel(/I want to share/).check();
  await expect(guide).toHaveAttribute(
    "href",
    "https://github.com/alijasin/couldya/blob/master/CONTRIBUTING.md",
  );
  await expect(
    page.getByRole("button", { name: "Unlisted · No build report" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await page.getByRole("button", { name: "Edit package" }).click();
  await page.getByLabel("Package JSON").fill(JSON.stringify(pkg));
  await expect(guide).toHaveCount(0);
  await page.evaluate(
    (hash) => (location.hash = hash),
    createFunction(pkg).hash,
  );
  await expect(page.getByText(/Unreviewed function/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Unlisted · No build report" }),
  ).toBeVisible();
  await expect(page.getByLabel(/Volunteer names/)).toHaveValue("");
  expect(requests).toEqual([]);
});

test("a recipient can add a choice offline, resolve conflicts and pass on an unlisted copy", async ({
  page,
  browser,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto(site + starter.hash);
  await expect(page.getByLabel("Project name")).toBeVisible();
  await context.setOffline(true);
  await page.getByLabel("Project name").fill(secret);
  await page.getByRole("button", { name: "Check examples" }).click();
  await expect(page.getByText("2 of 2 matched")).toBeVisible();
  await page.getByRole("button", { name: "Edit choices" }).press("Enter");
  const input = page.getByLabel("New option");
  const action = page.getByRole("combobox", { name: "Change", exact: true });
  await action.selectOption("24");
  await input.fill("20");
  await input.press("Enter");
  await expect(page.getByRole("alert")).toContainText("#1 “Partial sheet”");
  await expect(
    page.getByRole("button", { name: "Copy function link" }),
  ).toBeDisabled();
  await expect(page.getByLabel("Package JSON")).toHaveJSProperty(
    "readOnly",
    true,
  );
  expect(new URL(page.url()).hash).toBe(starter.hash);
  await action.selectOption("");
  await input.press("Enter");
  await expect(page.getByLabel("Project name")).toHaveValue("");
  await expect(page.getByText("2 of 2 matched")).toHaveCount(0);
  await expect(page.getByLabel("Output", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Copy function link" }).click();
  const link = await page.getByLabel("Function link").inputValue();
  const updated = parseFunction(new URL(link).hash);
  expect(updated.recipe.examples).toEqual(starter.tool.recipe.examples);
  expect(updated.recipe.source).toBe(starter.tool.recipe.source);
  expect(JSON.stringify(updated)).not.toContain(secret);
  expect(parseFunction(starter.hash)).toEqual(starter.tool);
  const other = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 320, height: 700 },
  });
  try {
    await other.goto(link);
    const layout = other.getByLabel("Labels per sheet");
    await expect(layout).toBeVisible();
    await other.context().setOffline(true);
    await layout.selectOption("20");
    await other.getByRole("spinbutton").fill("41");
    await other.getByRole("button", { name: "Run function" }).tap();
    await expect(other.getByLabel("Output", { exact: true })).toHaveValue(
      "Print run\nSheets: 3\nUnused labels: 19",
    );
    await other.getByRole("button", { name: "Edit choices" }).tap();
    await other.getByLabel("New option").fill("20");
    await other.getByRole("button", { name: "Preview choice" }).tap();
    await expect(other.getByRole("alert")).toContainText("already exists");
    expect(
      await other.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
    await other.getByRole("button", { name: "Discard choice" }).tap();
    await expect(
      other.getByRole("button", { name: "Copy function link" }),
    ).toBeEnabled();
  } finally {
    await other.close();
  }
  await page.goBack();
  await expect(
    page.getByLabel("Labels per sheet").locator("option"),
  ).toHaveCount(4);
});
