import { test, expect } from "@playwright/test";
import { createHash } from "node:crypto";

const api = (process.env.COULDYA_URL ?? "/") + "api/v1/";

test("published evidence matches the SDK bytes and normalized manifests", async ({
  request,
  page,
}) => {
  const sdkBytes = await (await request.get(api + "sdk.js")).body();
  const sha256 = (value: string | Buffer) =>
    createHash("sha256").update(value).digest("hex");
  await page.goto(api + "example.html");
  const results = await page.evaluate(async () => {
    const url = new URL("./sdk.js", location.href).href;
    const sdk: typeof import("@couldya/sdk") = await import(url);
    const registry = await (await fetch("./catalog.json")).json();
    const report = await (await fetch("./quality.json")).json();
    const catalog = sdk.createCatalog(registry);
    return Promise.all(
      ["compare-lists", "image-converter", "word-counter"].map(async (id) => {
        const tool = catalog.get(id);
        return { tool, quality: await catalog.quality(tool, report) };
      }),
    );
  });
  for (const { tool, quality } of results) {
    expect(quality).toMatchObject({
      id: tool.id,
      version: tool.version,
      manifestSha256: sha256(JSON.stringify(tool)),
      sdkSha256: sha256(sdkBytes),
    });
    expect(quality!.checks.length).toBeGreaterThan(0);
    expect(quality!.checks.every((check) => check.passed)).toBe(true);
  }
});

test("no inherited checks for changed releases, other runners or unreviewed utilities", async ({
  page,
}) => {
  await page.goto(api + "example.html");
  const unknown = await page.evaluate(async () => {
    const url = new URL("./sdk.js", location.href).href;
    const sdk: typeof import("@couldya/sdk") = await import(url);
    const registry = await (await fetch("./catalog.json")).json();
    const report: import("@couldya/sdk").QualityReport = await (
      await fetch("./quality.json")
    ).json();
    const catalog = sdk.createCatalog(registry);
    const tool = catalog.get("word-counter");
    const changed = {
      ...tool,
      recipe: { kind: "script" as const, source: "return 'changed';" },
    };
    const replacement = sdk.createCatalog({ ...registry, tools: [changed] });
    const stale = "0".repeat(64);
    const entry = report.results.find((r) => r.id === tool.id)!;
    const cases = {
      missing: catalog.quality(tool, null),
      local: catalog.quality({ ...tool, id: "local-only" }, report),
      changed: catalog.quality(changed, report),
      sameVersionNewCode: replacement.quality(changed, report),
      runner: catalog.quality(tool, { ...report, runnerBuild: stale }),
      sdk: catalog.quality(tool, { ...report, sdkSha256: stale }),
      version: catalog.quality(tool, {
        ...report,
        results: [{ ...entry, version: "2.0.0" }],
      }),
      empty: catalog.quality(tool, {
        ...report,
        results: [{ ...entry, checks: [] }],
      }),
      duplicate: catalog.quality(tool, { ...report, results: [entry, entry] }),
      malformed: catalog.quality(tool, { ...report, version: 2 }),
    };
    return Promise.all(
      Object.entries(cases).map(async ([name, result]) => [name, await result]),
    );
  });
  for (const [name, value] of unknown) expect(value, String(name)).toBeNull();
});
