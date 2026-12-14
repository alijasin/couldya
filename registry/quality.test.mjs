import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import test from "node:test";
import { chromium } from "@playwright/test";
import { reportSchema } from "@couldya/protocol";
import { fixtures } from "./fixtures.mjs";

const api = new URL("./generated/api/v1/", import.meta.url);
const target = new URL("quality.json", api);

test(
  "run the shared fixtures through the built browser SDK",
  { timeout: 60000 },
  async (t) => {
    writeFileSync(target, "null\n");
    const sdk = readFileSync(new URL("sdk.js", api));
    const registry = JSON.parse(
      readFileSync(new URL("catalog.json", api), "utf8"),
    );
    const sdkSha256 = createHash("sha256").update(sdk).digest("hex");
    assert.equal(registry.sdkSha256, sdkSha256);

    const channel =
      process.env.BROWSER_CHANNEL ||
      (process.platform === "win32" ? "msedge" : undefined);
    const browser = await chromium.launch({ channel });
    t.after(() => browser.close());
    const page = await browser.newPage();
    // Serve the exact release bytes from memory. No live server or user input.
    await page.route("**/*", (route) => {
      switch (route.request().url()) {
        case "http://localhost/":
          return route.fulfill({
            contentType: "text/html",
            body: "<!doctype html><title>Checks</title>",
          });
        case "http://localhost/sdk.js":
          return route.fulfill({ contentType: "text/javascript", body: sdk });
        default:
          return route.abort();
      }
    });
    await page.goto("http://localhost/");
    await page.context().setOffline(true);
    const evidence = await page.evaluate(
      async ({ registry, fixtures }) => {
        const sdk = await import("/sdk.js");
        const catalog = sdk.createCatalog(registry);
        const results = [];
        for (const [id, cases] of Object.entries(fixtures)) {
          const tool = catalog.get(id);
          const checks = [];
          for (const fixture of cases) {
            let passed;
            if ("text" in fixture) {
              const output = await sdk.run(tool, { text: fixture.text });
              passed = output === fixture.expected;
            } else {
              const canvas = new OffscreenCanvas(7, 3);
              const ctx = canvas.getContext("2d");
              if (fixture.fill) {
                ctx.fillStyle = fixture.fill;
                ctx.fillRect(0, 0, 7, 3);
              }
              const file = new File(
                [await canvas.convertToBlob()],
                "sample.png",
                { type: "image/png" },
              );
              const output = await sdk.run(tool, {
                file,
                format: fixture.format,
              });
              const image = await createImageBitmap(output);
              ctx.clearRect(0, 0, 7, 3);
              ctx.drawImage(image, 0, 0);
              const pixel = ctx.getImageData(3, 1, 1, 1).data;
              passed =
                output.type === "image/" + fixture.format &&
                image.width === 7 &&
                image.height === 3 &&
                fixture.pixel.every((channel, i) => channel === pixel[i]);
              image.close();
            }
            if (!passed) throw Error(id + " failed: " + fixture.name);
            checks.push({ name: fixture.name, passed });
          }
          results.push({
            id,
            version: tool.version,
            manifestSha256: await sdk.manifestSha256(tool),
            checks,
          });
        }
        return { results, runnerBuild: sdk.runnerBuild };
      },
      { registry, fixtures },
    );
    const report = reportSchema.parse({
      version: 1,
      browser: (channel || "chromium") + " " + browser.version(),
      sdkSha256,
      ...evidence,
    });
    writeFileSync(target, JSON.stringify(report, null, 2) + "\n");
  },
);
