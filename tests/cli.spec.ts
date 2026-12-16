import { expect, test } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { DiscoveryEntry } from "@couldya/sdk";

const cli = "apps/cli/couldya.mjs";
function invoke(
  args: string[],
  input: string | Buffer = "",
  cwd = process.cwd(),
  overrides: NodeJS.ProcessEnv = {},
) {
  const env = { ...process.env, ...overrides };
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
    invoke(
      ["run", matches[0].id, "--manifest-sha256", matches[0].manifestSha256],
      "🍐\r\nÄpfel\r\n\r\nÄpfel\r\nPflaume",
    ),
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

test("Compare lists preserves plain CLI diagnostics without echoing input", () => {
  expect(invoke(["run", "compare-lists"], "private-example\n\nb\n\nc")).toEqual(
    {
      code: 0,
      out: "Found more than two lists. Remove blank lines within each list.",
      err: "",
    },
  );
});

test("a pinned JSON minifier preserves tokens at the input limit and reports malformed JSON", () => {
  const matches: DiscoveryEntry[] = JSON.parse(
    invoke(["list", "--query", "minify json"]).out,
  );
  expect(matches).toHaveLength(1);
  const { id, manifestSha256 } = matches[0];
  const args = ["run", id, "--manifest-sha256", manifestSha256];
  const input =
    '{ "a": 9007199254740993, "a": -0, "b": "🍐  \\u0020" }'.padStart(200000);
  expect(invoke(args, input)).toEqual({
    code: 0,
    out: '{"a":9007199254740993,"a":-0,"b":"🍐  \\u0020"}',
    err: "",
  });
  expect(invoke(args, input + " ")).toEqual({
    code: 1,
    out: "",
    err: "Text exceeds the input limit.\n",
  });
  expect(invoke(args, '{"synthetic": 1 2}')).toEqual({
    code: 0,
    out: "Invalid JSON. Enter one complete JSON value.",
    err: "",
  });
});

test("reject unsupported commands and invalid stdin without echoing data", () => {
  const marker = "SYNTHETIC_PRIVATE_INPUT";
  const run = ["run", "word-counter"];
  for (const [args, input, reason] of [
    [["list", "--query"], marker, /Usage/],
    [["list", "--query", marker, "extra"], marker, /Usage/],
    [["run", "../" + marker], marker, /shared text/],
    [["run", "image-converter"], marker, /shared text/],
    [[...run, marker], marker, /Usage/],
    [[...run, "--manifest-sha256"], marker, /Usage/],
    [[...run, "--manifest-sha256", marker], marker, /64 lowercase/],
    [
      [...run, "--manifest-sha256", "0".repeat(64)],
      Buffer.from([0xff]),
      /pin mismatch/,
    ],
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

const api = "dist/api/v1/";
const sdk = api + "sdk.js";
const manifest = api + "manifests/word-counter.json";
const quality = api + "quality.json";
const discovery = api + "discovery.json";
function copyBuild(
  cwd: string,
  files = ["scripts/offline-browser.mjs", discovery, sdk, manifest, quality],
) {
  const path = (file: string) => join(cwd, file);
  for (const file of [cli, "apps/local/text.mjs", ...files]) {
    mkdirSync(dirname(path(file)), { recursive: true });
    copyFileSync(file, path(file));
  }
  return path;
}

test("CLI queries need only discovery metadata and preserve the original entries", ({}, info) => {
  const cwd = info.outputPath("metadata");
  copyBuild(cwd, [discovery]);
  const all = invoke(["list"], "", cwd);
  const entries: DiscoveryEntry[] = JSON.parse(all.out);
  const search = (query: string) =>
    invoke(["list", "--query", query], Buffer.from([0xff]), cwd, {
      BROWSER_CHANNEL: "nonexistent",
    });
  expect(search("  ")).toEqual(all);
  const counter = entries.find((entry) => entry.id === "word-counter");
  expect(counter).toBeDefined();
  expect(search(" TIME\tWord-Counter ")).toEqual({
    code: 0,
    out: JSON.stringify([counter]) + "\n",
    err: "",
  });
  for (const query of [".*", "image-converter", "inWord", "minify reading"]) {
    expect(search(query)).toEqual({ code: 0, out: "[]\n", err: "" });
  }
});

test("a pin rejects stale selections before decoding stdin or launching a browser", ({}, info) => {
  const cwd = info.outputPath("checkout");
  const path = copyBuild(cwd);
  const entries: DiscoveryEntry[] = JSON.parse(invoke(["list"], "", cwd).out);
  const { id, manifestSha256 } = entries.find((e) => e.id === "word-counter")!;
  const args = ["run", id, "--manifest-sha256", manifestSha256];
  // Decoding stdin or starting Playwright would produce different errors.
  const reject = (reason: RegExp) => {
    const result = invoke(args, Buffer.from([0xff]), cwd, {
      BROWSER_CHANNEL: "nonexistent",
    });
    expect(result).toEqual({
      code: 1,
      out: "",
      err: expect.stringMatching(reason),
    });
  };
  const index = JSON.parse(readFileSync(discovery, "utf8"));
  const selected = index.tools.find((e: DiscoveryEntry) => e.id === id);
  const original = readFileSync(manifest, "utf8");
  const tool = JSON.parse(original);
  selected.version = "9.0.0";
  writeFileSync(path(discovery), JSON.stringify(index));
  reject(/inconsistent artifacts/);
  copyFileSync(discovery, path(discovery));

  writeFileSync(path(manifest), original + "\n");
  reject(/pin mismatch/);
  tool.recipe.source = "return text;";
  const changed = JSON.stringify(tool);
  writeFileSync(path(manifest), changed);
  reject(/pin mismatch/);
  // A consistent new index and manifest still need renewed approval.
  selected.version = tool.version;
  selected.manifestSha256 = createHash("sha256").update(changed).digest("hex");
  writeFileSync(path(discovery), JSON.stringify(index));
  reject(/pin mismatch/);
  // A fresh pin cannot substitute for matching evidence.
  args[3] = selected.manifestSha256;
  expect(invoke(args, "SYNTHETIC_PRIVATE_INPUT", cwd)).toEqual({
    code: 1,
    out: "",
    err: "Missing or inconsistent artifacts. Run npm run build.\n",
  });
});

test("reject inconsistent SDK, manifest or evidence in a disposable build copy", ({}, info) => {
  const cwd = info.outputPath("checkout");
  const path = copyBuild(cwd);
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

test("find duplicate roster entries via the CLI and run with a manifest pin", () => {
  const matches: DiscoveryEntry[] = JSON.parse(
    invoke(["list", "--query", "roster duplicates"]).out,
  );
  expect(matches).toHaveLength(1);
  const [{ id, manifestSha256 }] = matches;
  expect(
    invoke(
      ["run", id, "--manifest-sha256", manifestSha256],
      "Zoë\r\nJo\r\n\r\nJo\rzoë\r Zoë ",
    ),
  ).toEqual({
    code: 0,
    err: "",
    out: '"Zoë" × 2 · lines 1, 6\n"Jo" × 2 · lines 2, 4',
  });
});
