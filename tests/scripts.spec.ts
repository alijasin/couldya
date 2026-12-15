import { expect, test } from "@playwright/test";

test("word counter runs in airplane mode after opening", async ({
  page,
  context,
}) => {
  await page.goto((process.env.COULDYA_URL ?? "/") + "#/catalog/word-counter");
  await expect(page.getByText("Works in airplane mode")).toBeVisible();
  await context.setOffline(true);
  await page.getByLabel("Input text").fill("Three little\nwords");
  await page.getByRole("button", { name: "Run utility" }).click();
  await expect(page.getByLabel("Output")).toHaveValue(
    "3 words\nReading time: 1 min",
  );
});

test("oversized edits never run a truncated prefix and users can recover offline", async ({
  page,
  context,
}) => {
  await page.goto((process.env.COULDYA_URL ?? "/") + "#/catalog/json-minifier");
  const input = page.getByLabel("Input text");
  const output = page.getByLabel("Output");
  const run = page.getByRole("button", { name: "Run utility" });
  await expect(input).toBeVisible();
  await context.setOffline(true);
  await input.fill("42");
  await run.click();
  await expect(output).toHaveValue("42");
  await input.selectText();
  // With native maxLength, the final digit disappears and 12 becomes 1.
  await page.keyboard.insertText(" ".repeat(199999) + "12");
  await expect(page.getByRole("alert")).toContainText("unchanged");
  await expect(input).toHaveValue("42");
  await expect(output).toHaveCount(0);
  await expect(run).toBeDisabled();
  await input.selectText();
  await page.keyboard.insertText(" ".repeat(199998) + "12");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await run.click();
  await expect(output).toHaveValue("12");
});

test("a local script only receives text, stays inert until run and survives reload", async ({
  page,
}) => {
  await page.goto("/");
  const tool = {
    schema: 1,
    id: "test-script",
    name: "Test script",
    version: "1.0.0",
    description: "Inspect guest globals",
    permissions: [],
    recipe: {
      kind: "script",
      source:
        "return [typeof fetch,typeof document,typeof globalThis.postMessage,typeof localStorage,typeof WebSocket,typeof navigator, text].join('|');",
    },
  };
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "sample.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(tool)),
    });
  await page.getByText("Publish locally").click();
  await expect(page.getByText("Published locally")).toBeVisible();
  await page.reload();
  await page.getByText("View utility code").click();
  await expect(page.getByText(tool.recipe.source)).toBeVisible();
  const input = 'It\'s 🧡 "text" <b>literal</b>';
  await page.getByLabel("Input text").fill(input);
  await expect(page.getByLabel("Output")).toHaveCount(0);
  await page.getByText("Run utility").click();
  await expect(page.getByLabel("Output")).toHaveValue(
    "undefined|".repeat(6) + input,
  );
});

test("terminate runaway code and reject non-text or excessive output", async ({
  page,
}) => {
  await page.goto("/");
  const tool = {
    schema: 1,
    id: "limits",
    name: "Limits",
    version: "1.0.0",
    description: "Test limits",
    permissions: [],
    recipe: {
      kind: "script",
      source:
        "if(text==='loop')while(true){}; if(text==='object')return {}; if(text==='long')return 'x'.repeat(200001); if(text==='throw')throw Error('private data'); return text;",
    },
  };
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "limits.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(tool)),
    });
  for (const [input, msg] of [
    ["object", "plain text"],
    ["long", "exceeds"],
    ["throw", "Script failed"],
    ["loop", "Time limit"],
  ]) {
    await page.getByLabel("Input text").fill(input);
    await page.getByText("Run utility").click();
    await expect(page.getByRole("alert")).toContainText(msg, { timeout: 7500 });
    await expect(page.getByLabel("Output")).toHaveCount(0);
  }
  await page.getByLabel("Input text").fill("ok");
  await page.getByText("Run utility").click();
  await expect(page.getByLabel("Output")).toHaveValue("ok");
});
