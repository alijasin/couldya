import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const api = new URL("../../dist/api/v1/", import.meta.url);
const usage = [
  "Usage",
  "  node apps/cli/couldya.mjs list [--query <terms>]",
  "    Search shared text utilities and return discovery entries as JSON.",
  "  node apps/cli/couldya.mjs run <id> [--manifest-sha256 <digest>]",
  "    Pipe UTF-8 to stdin. To pin a utility, pass manifestSha256 from list.",
].join("\n");
const rebuild = "Missing or inconsistent artifacts. Run npm run build.";
class CliError extends Error {}

function read(name) {
  return readFileSync(new URL(name, api));
}

async function readInput(limit) {
  if (process.stdin.isTTY) throw new CliError("Pipe UTF-8 text to stdin.");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  try {
    for await (const chunk of process.stdin) {
      text += decoder.decode(chunk, { stream: true });
      if (text.length > limit)
        throw new CliError("Text exceeds the input limit.");
    }
    return text + decoder.decode();
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw new CliError("Could not read UTF-8 text from stdin.");
  }
}

async function readManifest(entry, pin) {
  const bytes = read("manifests/" + entry.id + ".json");
  const raw = bytes.toString("utf8");
  if (pin === undefined) return raw;
  // The generator writes the normalized JSON bytes verbatim. Check the same
  // buffer we'll pass to the browser, even when ID and version haven't changed.
  if (
    pin !== entry.manifestSha256 ||
    createHash("sha256").update(bytes).digest("hex") !== pin
  )
    throw new CliError("Manifest pin mismatch. Review the selection again.");
  const { verifyManifest } = await import("@couldya/sdk/catalog");
  await verifyManifest(entry, raw);
  return raw;
}

async function execute(entry, sdkSha256, pin) {
  const sdkBytes = read("sdk.js");
  if (createHash("sha256").update(sdkBytes).digest("hex") !== sdkSha256)
    throw new CliError(rebuild);
  const raw = await readManifest(entry, pin);
  const evidence = JSON.parse(read("quality.json"));
  const limit = entry.input.maxCodeUnits;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200_000)
    throw new CliError(rebuild);
  const text = await readInput(limit);

  // Disable Playwright protocol logging in this process before loading it.
  delete process.env.DEBUG;
  delete process.env.PWDEBUG;
  const { openOfflineBrowser } =
    await import("../../scripts/offline-browser.mjs");
  const { browser, page } = await openOfflineBrowser(sdkBytes).catch(() => {
    throw new CliError(
      "Could not start the offline browser. Check the Playwright installation.",
    );
  });
  try {
    const verified = await page.evaluateHandle(
      async ({ entry, raw, evidence, sdkSha256 }) => {
        if (navigator.onLine) throw Error("Offline context required");
        const sdk = await import("/sdk.js");
        const tool = await sdk.verifyManifest(entry, raw);
        const catalog = sdk.createCatalog({
          version: 1,
          tools: [tool],
          sdkSha256,
        });
        if (!(await catalog.quality(tool, evidence)))
          throw Error("No matching checks");
        return { sdk, tool };
      },
      { entry, raw, evidence, sdkSha256 },
    );
    // Keep input out of all verification and error paths.
    const result = await verified
      .evaluate(({ sdk, tool }, text) => sdk.run(tool, { text }), text)
      .catch(() => {
        throw new CliError(
          "Utility failed. Check input size and execution limits.",
        );
      });
    if (typeof result !== "string") throw new CliError("Expected text output.");
    return result;
  } finally {
    await browser.close();
  }
}

async function main(args) {
  const [command, id, flag, pin] = args;
  if (command === "--help" && args.length === 1) return usage + "\n";
  const list =
    command === "list" &&
    (args.length === 1 || (args.length === 3 && args[1] === "--query"));
  const run =
    command === "run" &&
    (args.length === 2 || (args.length === 4 && flag === "--manifest-sha256"));
  if (!list && !run) throw new CliError(usage);
  if (pin !== undefined && !/^[a-f0-9]{64}$/.test(pin))
    throw new CliError("Expected 64 lowercase hex digits from manifestSha256.");
  const index = JSON.parse(read("discovery.json"));
  if (
    index.version !== 1 ||
    index.execution.runtime !== "browser" ||
    index.execution.feeRequired !== false ||
    index.execution.local !== true ||
    index.execution.network !== false
  )
    throw new CliError(rebuild);
  const tools = index.tools.filter(
    (entry) =>
      entry.input.type === "text" &&
      entry.output.type === "text" &&
      entry.permissions.length === 0,
  );
  if (list) {
    if (args.length === 1) return JSON.stringify(tools) + "\n";
    const { searchMetadata } = await import("@couldya/sdk/catalog");
    return JSON.stringify(searchMetadata(tools, args[2])) + "\n";
  }

  const matches = tools.filter((entry) => entry.id === id);
  if (matches.length !== 1 || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id))
    throw new CliError(
      "Expected a shared text utility ID. Use list to see available tools.",
    );
  const [entry] = matches;
  return execute(entry, index.sdkSha256, pin);
}

try {
  process.stdout.write(await main(process.argv.slice(2)));
} catch (error) {
  // Browser, parser and filesystem errors can contain private values.
  process.stderr.write(
    (error instanceof CliError ? error.message : rebuild) + "\n",
  );
  process.exitCode = 1;
}
