import { test, expect } from "@playwright/test";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseFunction } from "@couldya/sdk/functions";
import { manifestSha256 } from "@couldya/sdk/catalog";
import type { DiscoveryEntry } from "@couldya/sdk";

const marker = "SYNTHETIC_PRIVATE_INPUT";
const api = "dist/api/v1/";
const examples = JSON.parse(readFileSync(api + "examples.json", "utf8"));
type SearchResult = { tools: DiscoveryEntry[]; runEnabled: boolean };

async function session(
  enabled: boolean,
  check: (client: Client) => Promise<void>,
  root = process.cwd(),
  browser = process.env.BROWSER_CHANNEL,
) {
  const config = JSON.parse(
    execFileSync(
      process.execPath,
      [join(root, "apps/mcp/config.mjs"), ...(enabled ? ["--allow-run"] : [])],
      { encoding: "utf8" },
    ),
  ).mcpServers.couldya;
  const transport = new StdioClientTransport({
    ...config,
    cwd: resolve("tests"),
    args: [
      "--import",
      pathToFileURL(resolve("tests/no-network.mjs")).href,
      ...config.args,
    ],
    stderr: "pipe",
    env: browser ? { BROWSER_CHANNEL: browser } : {},
  });
  let diagnostics = "";
  transport.stderr?.on("data", (chunk) => {
    diagnostics += chunk;
  });
  const client = new Client(
    { name: "couldya-test", version: "1.0.0" },
    { versionNegotiation: { mode: enabled ? "auto" : "legacy" } },
  );
  try {
    await client.connect(transport);
    await check(client);
  } finally {
    await client.close();
    expect(diagnostics).not.toContain(marker);
    expect(diagnostics).not.toContain("Unexpected network access");
  }
}

test("read-only MCP exposes metadata and checks without a browser or run permission", async () => {
  await session(
    false,
    async (client) => {
      expect(
        (await client.listTools()).tools.map((t) => t.name).sort(),
      ).toEqual([
        "add_choice",
        "create_function",
        "create_image_link",
        "inspect",
        "search",
      ]);
      const image = await client.callTool({
        name: "inspect",
        arguments: { id: "image-converter" },
      });
      expect(image.structuredContent).toMatchObject({
        taskPages: expect.arrayContaining([
          expect.objectContaining({
            url: "https://alijasin.github.io/couldya/tasks/resize-photo-to-300x300/",
          }),
        ]),
      });
      const found = await client.callTool({ name: "search", arguments: {} });
      const { tools, runEnabled } = found.structuredContent as SearchResult;
      expect(runEnabled).toBe(false);
      expect(tools.map((t) => t.id)).toContain("word-counter");
      for (const { id, manifestSha256, input } of tools) {
        expect(input.type).toBe("text");
        const info = await client.callTool({
          name: "inspect",
          arguments: { id },
        });
        expect(info.structuredContent).toMatchObject({
          id,
          manifestSha256,
          permissions: [],
          runEnabled: false,
          execution: { network: false, local: true, feeRequired: false },
          quality: { status: "passed", manifestSha256 },
        });
        expect(info.structuredContent).not.toHaveProperty("recipe");
      }
      const { id, manifestSha256 } = tools[0];
      await expect(
        client.callTool({
          name: "run",
          arguments: { id, manifestSha256, text: marker },
        }),
      ).rejects.toThrow(/not found|unknown tool/i);
    },
    process.cwd(),
    "nonexistent",
  );
});

test("fresh MCP client finds, inspects and runs shared text examples offline", async () => {
  await session(true, async (client) => {
    const tools = (await client.listTools()).tools;
    expect(tools.map((t) => t.name).sort()).toEqual([
      "add_choice",
      "create_function",
      "create_image_link",
      "inspect",
      "run",
      "search",
    ]);
    expect(tools.find((t) => t.name === "run")?.inputSchema.required).toContain(
      "manifestSha256",
    );
    for (const query of [
      "minify JSON",
      "find duplicate JSON keys",
      "pretty print JSON",
      "reading time",
      "shared items",
      "duplicate lines",
      "csv to json",
    ]) {
      const result = await client.callTool({
        name: "search",
        arguments: { query },
      });
      const { tools: matches } = result.structuredContent as SearchResult;
      expect(matches).toHaveLength(1);
      const { id, manifestSha256 } = matches[0];
      const info = await client.callTool({
        name: "inspect",
        arguments: { id },
      });
      expect(info.structuredContent).toMatchObject({
        id,
        manifestSha256,
        quality: { status: "passed" },
      });
      const { text, expected } = examples[id];
      const run = await client.callTool({
        name: "run",
        arguments: { id, manifestSha256, text },
      });
      expect(run.structuredContent).toEqual({
        id,
        manifestSha256,
        text: expected,
      });
      expect(run.content).toEqual([{ type: "text", text: expected }]);
    }
  });
});

test("MCP bounds concurrent runs, accepts cancellation and recovers", async () => {
  await session(true, async (client) => {
    const match = await client.callTool({
      name: "search",
      arguments: { query: "reading time" },
    });
    const [{ id, manifestSha256 }] = (match.structuredContent as SearchResult)
      .tools;
    const request = {
      name: "run",
      arguments: { id, manifestSha256, text: "two words" },
    };
    const controller = new AbortController();
    const pending = client.callTool(request, { signal: controller.signal });
    const second = await client.callTool(request);
    expect(second.isError).toBe(true);
    expect(JSON.stringify(second.content)).toContain("already running");
    controller.abort();
    await expect(pending).rejects.toThrow();
    // Let the server finish closing its one-use browser before the next run.
    await expect
      .poll(
        async () => {
          const result = await client.callTool(request);
          if (result.isError) {
            expect(JSON.stringify(result.content)).toContain("already running");
            return false;
          }
          expect(result.structuredContent).toMatchObject({
            text: "2 words\nReading time: 1 min",
          });
          return true;
        },
        { timeout: 10000 },
      )
      .toBe(true);
  });
});

test("MCP rejects stale pins, invalid input and stale evidence without echoing text", async ({}, info) => {
  const root = info.outputPath("checkout");
  const file = (name: string) => join(root, name);
  const manifest = api + "manifests/word-counter.json";
  const report = api + "quality.json";
  for (const name of [
    "package.json",
    "apps/local/text.mjs",
    "apps/mcp/config.mjs",
    "apps/mcp/server.mjs",
    api + "discovery.json",
    api + "sdk.js",
    manifest,
    api + "manifests/volunteer-groups.json",
    report,
  ]) {
    mkdirSync(dirname(file(name)), { recursive: true });
    copyFileSync(name, file(name));
  }
  await session(
    true,
    async (client) => {
      const id = "word-counter";
      const inspect = async () =>
        (await client.callTool({ name: "inspect", arguments: { id } }))
          .structuredContent as DiscoveryEntry & { quality: unknown };
      const { manifestSha256 } = await inspect();
      const parent = (
        await client.callTool({
          name: "inspect",
          arguments: { id: "volunteer-groups" },
        })
      ).structuredContent as DiscoveryEntry;
      const remix = () =>
        client.callTool({
          name: "add_choice",
          arguments: {
            id: parent.id,
            manifestSha256: parent.manifestSha256,
            key: "groups",
            option: "10",
          },
        });
      const reject = async (patch: Record<string, unknown>, reason: RegExp) => {
        const result = await client.callTool({
          name: "run",
          arguments: { id, manifestSha256, text: marker, ...patch },
        });
        expect(result.isError).toBe(true);
        expect(JSON.stringify(result.content)).toMatch(reason);
        expect(JSON.stringify(result)).not.toContain(marker);
      };
      await reject({ manifestSha256: "0".repeat(64) }, /pin mismatch/);
      await reject({ manifestSha256: undefined }, /manifestSha256/);
      await reject({ text: marker + "x".repeat(200000) }, /200000/);
      await reject({ id: "image-converter" }, /shared text/);
      await reject({ source: marker }, /Unexpected arguments/);
      await reject({ [marker]: "invalid" }, /Unexpected arguments/);
      const evidence = JSON.parse(readFileSync(report, "utf8"));
      evidence.runnerBuild = "0".repeat(64);
      writeFileSync(file(report), JSON.stringify(evidence));
      expect((await inspect()).quality).toEqual({ status: "unknown" });
      await reject({}, /matching build checks/);
      writeFileSync(file(report), "null");
      expect((await inspect()).quality).toEqual({ status: "unknown" });
      await reject({}, /matching build checks/);
      expect(await remix()).toMatchObject({
        isError: true,
        content: [{ text: expect.stringMatching(/matching build checks/) }],
      });
      copyFileSync(report, file(report));
      const form = api + "manifests/volunteer-groups.json";
      writeFileSync(file(form), readFileSync(form, "utf8") + "\n");
      expect(await remix()).toMatchObject({
        isError: true,
        content: [{ text: expect.stringMatching(/pin mismatch/) }],
      });
      writeFileSync(file(manifest), readFileSync(manifest, "utf8") + "\n");
      await reject({}, /pin mismatch/);
    },
    root,
    "nonexistent",
  );
});

test("agents can create unlisted form links without execution, and a recipient can independently check them offline", async ({
  page,
  context,
}) => {
  const site = process.env.COULDYA_URL ?? "/";
  await page.goto(site + "api/v1/example.html");
  await expect(page.getByRole("button", { name: "Run locally" })).toBeEnabled();
  await context.setOffline(true);
  await session(
    false,
    async (client) => {
      for (const trial of [
        {
          id: "volunteer-groups",
          pin: "fa2c9ea7771a8a34bcf073016690b65fd06a4fbc5b903175130ffa4ed7065e0a",
          cases: [
            {
              name: "Two case variants",
              values: {
                names: " Jo \r\n\t\njo\nJo\nYu\n Max",
                groups: "2",
                dedupe: true,
              },
              expected: "Group 1: Jo, Yu\nGroup 2: jo, Max",
            },
            {
              name: "Empty groups",
              values: { names: "A\nA", groups: "3", dedupe: false },
              expected: "Group 1: A\nGroup 2: A\nGroup 3: (empty)",
            },
          ],
        },
        {
          id: "floor-tile-boxes",
          pin: "aaaeb4196276387bd80c7ba66bbde9e9ee578e09dbe71f3f8e0130b2247eed76",
          cases: [
            {
              name: "Exact decimal fit",
              values: { length: 2.1, width: 3, coverage: 1.26, waste: "0%" },
              expected: "5 boxes",
            },
            {
              name: "Just beyond a full box",
              values: { length: 2.101, width: 3, coverage: 1.26, waste: "0%" },
              expected: "6 boxes",
            },
          ],
        },
      ]) {
        const pkg = JSON.parse(
          readFileSync("evals/fixtures/" + trial.id + ".couldya.json", "utf8"),
        );
        const create = (value: unknown) =>
          client.callTool({
            name: "create_function",
            arguments: { package: value },
          });
        const response = await create(pkg);
        expect(response.structuredContent).toMatchObject({
          manifestSha256: trial.pin,
          listed: false,
          status: "unexecuted",
        });
        const url = new URL(
          (response.structuredContent as { url: string }).url,
        );
        expect(url.origin + url.pathname).toBe(
          "https://alijasin.github.io/couldya/",
        );
        expect(url.search).toBe("");
        const checked = await page.evaluate(
          async ({ hash, cases }) => {
            const sdk: typeof import("@couldya/sdk") = await import(
              new URL("sdk.js", location.href).href
            );
            const tool = sdk.parseFunction(hash);
            return [
              await sdk.checkFunction(tool),
              await sdk.checkFunction(tool, cases),
            ];
          },
          { hash: url.hash, cases: trial.cases },
        );
        expect(checked.map((r) => r.origin)).toEqual(["package", "caller"]);
        for (const report of checked) {
          expect(report.manifestSha256).toBe(trial.pin);
          expect(report.checks).toHaveLength(
            report.origin === "caller" ? 2 : 3,
          );
          expect(report.checks.every((c) => c.passed)).toBe(true);
        }
        const invalid = await create({ ...pkg, permissions: ["network"] });
        expect(invalid.isError).toBe(true);
        expect(invalid.structuredContent).toBeUndefined();
      }
    },
    process.cwd(),
    "nonexistent",
  );
});

test("agents can find reviewed forms and hand off a public URL, even with text run enabled forms cannot run", async () => {
  await session(
    true,
    async (client) => {
      const teams = await client.callTool({
        name: "search",
        arguments: { query: "teams" },
      });
      expect(teams.structuredContent).toMatchObject({
        functions: [{ id: "volunteer-groups" }],
      });
      const result = await client.callTool({
        name: "search",
        arguments: { query: "floor tile" },
      });
      const { functions, tools } = result.structuredContent as SearchResult & {
        functions: DiscoveryEntry[];
      };
      expect(tools).toEqual([]);
      expect(functions).toHaveLength(1);
      const [{ id, manifestSha256 }] = functions;
      expect(id).toBe("floor-tile-boxes");
      const info = await client.callTool({
        name: "inspect",
        arguments: { id },
      });
      expect(info.structuredContent).toMatchObject({
        url: "https://alijasin.github.io/couldya/tools/" + id + "/",
        runEnabled: false,
        listing: { id, manifestSha256, credit: expect.any(String) },
        example: examples[id],
        quality: {
          status: "passed",
          manifestSha256,
          scope: "build",
          groups: [
            {
              origin: "author",
              names: expect.arrayContaining(["Exact fit with waste"]),
            },
            {
              origin: "review",
              names: ["Exact decimal fit", "Just beyond a full box"],
            },
          ],
          checks: expect.arrayContaining([
            { name: expect.stringMatching(/^Author/), passed: true },
            { name: expect.stringMatching(/^Review/), passed: true },
          ]),
        },
      });
      expect(info.structuredContent).not.toHaveProperty("recipe");
      const response = await client.callTool({
        name: "run",
        arguments: { id, manifestSha256, text: marker },
      });
      expect(response.isError).toBe(true);
      expect(JSON.stringify(response.content)).toContain("shared text utility");
    },
    process.cwd(),
    "nonexistent",
  );
});

test("read-only agent prepares a square JPEG link for an offline recipient", async ({
  page,
  context,
}) => {
  const site = process.env.COULDYA_URL ?? "/";
  await session(
    false,
    async (client) => {
      const found = await client.callTool({
        name: "search",
        arguments: { query: "resize jpg" },
      });
      expect(found.structuredContent).toMatchObject({
        images: [{ id: "image-converter" }],
      });
      const info = await client.callTool({
        name: "inspect",
        arguments: { id: "image-converter" },
      });
      expect(info.structuredContent).toMatchObject({
        quality: { status: "passed" },
        runEnabled: false,
        linkTool: "create_image_link",
      });
      const call = (args: Record<string, unknown>) =>
        client.callTool({ name: "create_image_link", arguments: args });
      const args = {
        format: "jpeg",
        limitKB: 100,
        resize: { mode: "pad", width: 300, height: 300 },
      };
      const response = await call(args);
      const hash = "#/image/v2/jpeg/100/auto/300x300/pad";
      expect(response.structuredContent).toMatchObject({
        url: "https://alijasin.github.io/couldya/" + hash,
        status: "awaiting_user_image",
        listed: false,
      });
      for (const invalid of [
        { ...args, path: marker },
        { format: "png", quality: 80 },
        { format: "jpeg", resize: { width: 8000, height: 8000, mode: "fit" } },
      ]) {
        const rejected = await call(invalid);
        expect(rejected.isError).toBe(true);
        expect(JSON.stringify(rejected)).not.toContain(marker);
      }
      await page.goto(site + hash);
      await expect(page.getByLabel("Width (px)")).toHaveValue("300");
      await context.setOffline(true);
      const bytes = await page.evaluate(() => {
        const c = document.createElement("canvas");
        c.width = 420;
        c.height = 210;
        return c.toDataURL().split(",")[1];
      });
      await page
        .locator("input[type=file]")
        .first()
        .setInputFiles({
          name: "test.png",
          mimeType: "image/png",
          buffer: Buffer.from(bytes, "base64"),
        });
      await page.getByRole("button", { name: "Compress image" }).click();
      const preview = page.getByAltText("Converted preview");
      await expect(preview).toHaveJSProperty("naturalWidth", 300);
      await expect(preview).toHaveJSProperty("naturalHeight", 300);
      await expect(page.getByText("Within 100 KB")).toBeVisible();
    },
    process.cwd(),
    "nonexistent",
  );
});

test("task search is explicit and separates requested dimensions from unchanged discovery entries", async () => {
  await session(
    false,
    async (client) => {
      const search = async (query: string, mode?: string) =>
        (await client.callTool({ name: "search", arguments: { query, mode } }))
          .structuredContent as { images: DiscoveryEntry[] };
      expect(await search("JSON to CSV")).toMatchObject({
        tools: [{ id: "csv-to-json" }],
      });
      for (const q of ["JSON to CSV", "convert my JSON to CSV"]) {
        expect(await search(q, "task")).toMatchObject({
          tools: [],
          match: { matchedBy: "none" },
        });
      }
      expect(await search("convert my CSV to JSON", "task")).toMatchObject({
        tools: [{ id: "csv-to-json" }],
      });
      expect(await search("pretty-print JSON")).toMatchObject({ tools: [] });
      for (const q of ["pretty-print JSON", "make JSON readable"]) {
        expect(await search(q, "task")).toMatchObject({
          tools: [{ id: "json-formatter" }],
          match: { matchedBy: "task", terms: ["format", "json"] },
        });
      }
      expect(await search("compact JSON", "task")).toMatchObject({
        tools: [{ id: "json-minifier" }],
        match: { matchedBy: "task", terms: ["minify", "json"] },
      });
      expect(await search("beautify JSON with comments", "task")).toMatchObject(
        { tools: [], match: { matchedBy: "none" } },
      );
      const query = "make a picture 300x300";
      expect(await search(query)).toMatchObject({ images: [] });
      const result = await search(query, "task");
      expect(result).toMatchObject({
        images: [{ id: "image-converter" }],
        match: {
          matchedBy: "task",
          terms: ["photo", "resize"],
          dimensions: { width: 300, height: 300 },
        },
      });
      expect(result?.images).toEqual((await search("image-converter"))?.images);
      expect(await search("split into teams", "task")).toMatchObject({
        functions: [{ id: "volunteer-groups" }],
      });
      expect(await search("list differences", "task")).toMatchObject({
        tools: [{ id: "compare-lists" }],
      });
      expect(
        await search("make a picture 300x300 animated", "task"),
      ).toMatchObject({ images: [], match: { matchedBy: "none" } });
    },
    process.cwd(),
    "nonexistent",
  );
});

test("read-only MCP extends a reviewed dropdown for ten groups and a fresh recipient runs it offline", async ({
  page,
  context,
}) => {
  const site = process.env.COULDYA_URL ?? "/";
  let hash = "";
  await session(
    false,
    async (client) => {
      const found = await client.callTool({
        name: "search",
        arguments: { query: "split into teams", mode: "task" },
      });
      const { functions } = found.structuredContent as {
        functions: DiscoveryEntry[];
      };
      expect(functions).toHaveLength(1);
      const [{ id, manifestSha256: pin }] = functions;
      const inspected = (
        await client.callTool({ name: "inspect", arguments: { id } })
      ).structuredContent as DiscoveryEntry & {
        remixTool: string;
        input: { fields: { type: string; key: string }[] };
      };
      expect(inspected).toMatchObject({
        remixTool: "add_choice",
        quality: { status: "passed" },
      });
      const { key } = inspected.input.fields.find((f) => f.type === "choice")!;
      const add = (patch: Record<string, unknown> = {}) =>
        client.callTool({
          name: inspected.remixTool,
          arguments: { id, manifestSha256: pin, key, option: "10", ...patch },
        });
      for (const [patch, reason] of [
        [{ manifestSha256: "0".repeat(64) }, /pin mismatch/],
        [{ manifestSha256: undefined }, /manifestSha256/],
        [{ id: "word-counter" }, /reviewed function/],
        [{ key: "names", option: marker }, /choice field/],
        [{ option: " 3 " }, /already available/],
        [{ values: { names: marker } }, /Unexpected arguments/],
        [{ option: marker + "\nX" }, /Cannot add/],
      ] as const) {
        const error = await add(patch);
        expect(error.isError).toBe(true);
        expect(JSON.stringify(error.content)).toMatch(reason);
        expect(JSON.stringify(error)).not.toContain(marker);
      }
      const result = await add();
      const data = result.structuredContent as {
        url: string;
        manifestSha256: string;
      };
      expect(data).toMatchObject({
        parent: { id, manifestSha256: pin, credit: expect.any(String) },
        added: { key, option: "10" },
        listed: false,
        status: "unexecuted",
        quality: { status: "unknown" },
        runEnabled: false,
      });
      const link = new URL(data.url);
      expect(link.origin + link.pathname + link.search).toBe(
        "https://alijasin.github.io/couldya/",
      );
      hash = link.hash;
      const tool = parseFunction(hash);
      expect(await manifestSha256(tool)).toBe(data.manifestSha256);
      expect(data.manifestSha256).not.toBe(pin);
      const original = JSON.parse(
        readFileSync(api + "manifests/" + id + ".json", "utf8"),
      );
      original.recipe.fields
        .find((f: { key: string }) => f.key === key)
        .options.push("10");
      expect(tool).toEqual(original);
      expect(
        (await client.callTool({ name: "inspect", arguments: { id } }))
          .structuredContent,
      ).toEqual(inspected);
    },
    process.cwd(),
    "nonexistent",
  );
  await page.goto(site + hash);
  const groups = page.getByLabel("Number of groups");
  await expect(groups).toHaveValue("2");
  await expect(
    page.getByRole("button", { name: /Unlisted .* No build report/ }),
  ).toBeVisible();
  await expect(page.getByLabel("Output", { exact: true })).toHaveCount(0);
  await context.setOffline(true);
  await groups.selectOption("10");
  await page
    .getByLabel(/Volunteer names/)
    .fill("A\nB\nC\nD\nE\nF\nG\nH\nI\nJ\nK\nL");
  await page.getByRole("button", { name: "Run function" }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveValue(
    "Group 1: A, K\nGroup 2: B, L\nGroup 3: C\nGroup 4: D\nGroup 5: E\nGroup 6: F\nGroup 7: G\nGroup 8: H\nGroup 9: I\nGroup 10: J",
  );
  expect(new URL(page.url()).hash).toBe(hash);
});

test("MCP flags only exact script diagnostics and never echoes private invalid input", async () => {
  await session(true, async (client) => {
    const checked = async (id: string) => {
      const info = await client.callTool({
        name: "inspect",
        arguments: { id },
      });
      const { manifestSha256 } = info.structuredContent as DiscoveryEntry;
      return async (
        text: string,
        expected: string,
        diagnostic?: Record<string, unknown>,
      ) => {
        const reply = await client.callTool({
          name: "run",
          arguments: { id, manifestSha256, text },
        });
        expect(reply.isError).toBeFalsy();
        expect(reply.content).toEqual([{ type: "text", text: expected }]);
        expect(reply.structuredContent).toEqual({
          id,
          manifestSha256,
          text: expected,
          ...(diagnostic && { diagnostic }),
        });
        expect(JSON.stringify(reply)).not.toContain(marker);
      };
    };
    const compare = await checked("compare-lists");
    const missing =
      "Enter two nonempty lists, one item per line, with a blank line between the lists.";
    const extra =
      "Found more than two lists. Remove blank lines within each list.";
    await compare(marker + "\nb", missing, { message: missing });
    await compare(marker + "\nb\n\nc\n\nd", extra, { message: extra });
    // A warning used as an ordinary list item must still produce a comparison.
    await compare(
      missing + "\n\n" + missing,
      "Only in A (0)\n\nOnly in B (0)\n\nIn both (1)\n" + missing,
    );
    const minify = await checked("json-minifier");
    const message = "Invalid JSON. Enter one complete JSON value.";
    await minify('["' + marker + '",\n 1 2]', message, {
      message,
      syntax: "json",
      line: 2,
      column: 4,
    });
    await minify('["' + marker + '",]', message, { message, syntax: "json" });
    await minify("  " + JSON.stringify(message), JSON.stringify(message));
    const keys = await checked("duplicate-json-keys");
    await keys('["' + marker + '",]', message, { message, syntax: "json" });
    const format = await checked("json-formatter");
    await format('["' + marker + '",]', message, { message, syntax: "json" });
    const csv = await checked("csv-to-json");
    const uneven =
      "Uneven CSV rows. Give every row the same number of fields, including empty cells.";
    await csv("id,city\r\n" + marker, uneven, { message: uneven });
    const duplicates = await checked("duplicate-lines");
    const limit = "Too many entries. Use at most 5,000 nonblank lines.";
    await duplicates((marker + "\n").repeat(5001), limit, { message: limit });
    await duplicates("Ada\nBea", "No duplicate lines.");
  });
});
