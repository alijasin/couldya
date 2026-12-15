import { expect, test } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { DiscoveryEntry } from "@couldya/sdk";

const cli = "apps/cli/couldya.mjs";
function invoke(
  args: string[],
  input: string | Buffer = "",
  cwd = process.cwd(),
) {
  const env = { ...process.env };
  delete env.FORCE_COLOR;
  const child = spawnSync(process.execPath, [cli, ...args], {
    cwd,
    input,
    env,
    encoding: "utf8",
    windowsHide: true,
    timeout: 15000,
  });
  expect(child.error).toBeUndefined();
  return { code: child.status, out: child.stdout, err: child.stderr };
}

test("select a shared text utility from JSON and pipe UTF-8 through the CLI", () => {
  const list = invoke(["list"]);
  expect(list.code).toBe(0);
  expect(list.err).toBe("");
  const entries: DiscoveryEntry[] = JSON.parse(list.out);
  expect(
    entries.every(
      (entry) => entry.input.type === "text" && !("recipe" in entry),
    ),
  ).toBe(true);
  const matches = entries.filter((entry) =>
    entry.description.includes("shared items"),
  );
  expect(matches).toHaveLength(1);
  expect(
    invoke(["run", matches[0].id], "🍐\r\nÄpfel\r\n\r\nÄpfel\r\nPflaume"),
  ).toEqual({
    code: 0,
    out: "Only in A (1)\n🍐\n\nOnly in B (1)\nPflaume\n\nIn both (1)\nÄpfel",
    err: "",
  });
  expect(invoke(["run", "word-counter"], "a".repeat(200000))).toEqual({
    code: 0,
    out: "1 word\nReading time: 1 min",
    err: "",
  });
});

test("reject unsupported commands and invalid stdin without echoing data", () => {
  const marker = "SYNTHETIC_PRIVATE_INPUT";
  const run = ["run", "word-counter"];
  for (const [args, input, reason] of [
    [["run", "../" + marker], marker, /shared text/],
    [["run", "image-converter"], marker, /shared text/],
    [[...run, marker], marker, /Usage/],
    [run, marker + "🧡".repeat(100000), /limit/],
    [run, Buffer.concat([Buffer.from(marker), Buffer.from([0xc3])]), /UTF-8/],
    // Valid input, but the result plus section headers exceeds the worker limit.
    [
      ["run", "compare-lists"],
      marker + "a".repeat(199970) + "\n\nx",
      /Utility failed/,
    ],
  ] as const) {
    const result = invoke([...args], input);
    expect(result.code).toBe(1);
    expect(result.out).toBe("");
    expect(result.err).toMatch(reason);
    expect(result.err).not.toContain(marker);
  }
});

test("reject inconsistent SDK, manifest or evidence in a disposable build copy", ({}, info) => {
  const cwd = info.outputPath("checkout");
  const api = "dist/api/v1/";
  const path = (file: string) => join(cwd, file);
  const sdk = api + "sdk.js";
  const manifest = api + "manifests/word-counter.json";
  const quality = api + "quality.json";
  for (const file of [
    cli,
    "scripts/offline-browser.mjs",
    api + "discovery.json",
    sdk,
    manifest,
    quality,
  ]) {
    mkdirSync(dirname(path(file)), { recursive: true });
    copyFileSync(file, path(file));
  }
  const run = () =>
    invoke(["run", "word-counter"], "SYNTHETIC_PRIVATE_INPUT", cwd);
  expect(run().code).toBe(0);
  for (const [file, changed] of [
    [sdk, readFileSync(sdk, "utf8") + "\n"],
    [
      manifest,
      JSON.stringify({
        ...JSON.parse(readFileSync(manifest, "utf8")),
        description: "Changed",
      }),
    ],
    [quality, "null"],
  ]) {
    writeFileSync(path(file), changed);
    expect(run()).toEqual({
      code: 1,
      out: "",
      err: "Missing or inconsistent artifacts. Run npm run build.\n",
    });
    copyFileSync(file, path(file));
  }
});
