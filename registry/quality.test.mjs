import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import test from "node:test";
import { openOfflineBrowser } from "../scripts/offline-browser.mjs";
import { functionCheckLabels, reportSchema } from "@couldya/protocol";
import { fixtures } from "./fixtures.mjs";

import reviews from "./reviews.json" with { type: "json" };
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

    const { browser, page, channel } = await openOfflineBrowser(sdk);
    t.after(() => browser.close());
    const evidence = await page.evaluate(
      async ({ registry, fixtures, reviews, functionCheckLabels }) => {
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
        for (const { id, manifestSha256, tests } of reviews) {
          const tool = catalog.get(id);
          const checks = [];
          for (const cases of [undefined, tests]) {
            const report = await sdk.checkFunction(tool, cases);
            if (report.manifestSha256 !== manifestSha256)
              throw Error("Stale function review");
            for (const { name, passed } of report.checks) {
              if (!passed)
                throw Error(id + " failed a " + report.origin + " check");
              checks.push({
                name: functionCheckLabels[cases ? "review" : "author"] + name,
                passed,
              });
            }
          }
          results.push({ id, version: tool.version, manifestSha256, checks });
        }
        return { results, runnerBuild: sdk.runnerBuild };
      },
      { registry, fixtures, reviews, functionCheckLabels },
    );
    assert.deepEqual(
      evidence.results.map((r) => r.id).sort(),
      registry.tools.map((t) => t.id).sort(),
    );
    const discovery = JSON.parse(
      readFileSync(new URL("discovery.json", api), "utf8"),
    );
    assert.equal(discovery.runnerBuild, evidence.runnerBuild);
    const report = reportSchema.parse({
      version: 1,
      browser: (channel || "chromium") + " " + browser.version(),
      sdkSha256,
      ...evidence,
    });
    writeFileSync(target, JSON.stringify(report, null, 2) + "\n");
  },
);
