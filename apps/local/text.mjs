import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { maxText } from "@couldya/protocol/limits";

const api = new URL("../../dist/api/v1/", import.meta.url);
export const rebuild =
  typeof __ONLYFUNCS_PORTABLE__ !== "undefined" && __ONLYFUNCS_PORTABLE__
    ? "Missing or inconsistent artifacts. Reinstall OnlyFuncs MCP."
    : "Missing or inconsistent artifacts. Run npm run build.";
export class LocalError extends Error {}

function read(name) {
  return readFileSync(new URL(name, api));
}

export function loadIndex() {
  const index = JSON.parse(read("discovery.json"));
  if (
    index.version !== 1 ||
    index.execution.runtime !== "browser" ||
    index.execution.feeRequired !== false ||
    index.execution.local !== true ||
    index.execution.network !== false
  )
    throw new LocalError(rebuild);
  const tools = index.tools.filter(
    (entry) =>
      entry.input.type === "text" &&
      entry.output.type === "text" &&
      entry.permissions.length === 0,
  );
  const images = index.tools.filter(
    (entry) =>
      entry.kind === "image" &&
      entry.input.type === "image" &&
      entry.output.type === "image" &&
      entry.permissions.length === 0,
  );
  const listings = index.listings ?? [];
  const functions = index.tools.filter(
    (entry) =>
      entry.kind === "function" &&
      entry.input.type === "form" &&
      entry.output.type === "text" &&
      entry.permissions.length === 0 &&
      listings.some(
        (l) => l.id === entry.id && l.manifestSha256 === entry.manifestSha256,
      ),
  );
  return {
    images,
    functions,
    listings,
    tools,
    execution: index.execution,
    sdkSha256: index.sdkSha256,
    runnerBuild: index.runnerBuild,
  };
}

export function select({ tools }, id) {
  const matches = tools.filter((entry) => entry.id === id);
  if (matches.length !== 1 || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id))
    throw new LocalError(
      "Expected a shared text utility ID. Check the available utilities.",
    );
  return matches[0];
}

export async function prepare(index, id, pin) {
  const entry = select(index, id);
  const { sdkSha256 } = index;
  const sdkBytes = read("sdk.js");
  if (createHash("sha256").update(sdkBytes).digest("hex") !== sdkSha256)
    throw new LocalError(rebuild);
  const bytes = read("manifests/" + entry.id + ".json");
  const raw = bytes.toString("utf8");
  let tool;
  if (pin !== undefined) {
    // Check exactly the bytes passed to the browser, even for the same version.
    if (
      pin !== entry.manifestSha256 ||
      createHash("sha256").update(bytes).digest("hex") !== pin
    )
      throw new LocalError(
        "Manifest pin mismatch. Review the selection again.",
      );
    const { verifyManifest } = await import("@couldya/sdk/catalog");
    tool = await verifyManifest(entry, raw);
  }
  let evidence = null;
  try {
    evidence = JSON.parse(read("quality.json"));
  } catch {
    // Inspection can report missing evidence. Execution always requires it.
  }
  // Inspection also supports image metadata. Only text jobs have a stdin limit.
  if (entry.input.type === "image") return { entry, tool, evidence };
  const limit = entry.input.maxCodeUnits;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > maxText)
    throw new LocalError(rebuild);
  return { entry, raw, tool, evidence, sdkBytes, sdkSha256, limit };
}

export async function execute(prepared, text, signal) {
  const { entry, raw, evidence, sdkBytes, sdkSha256, limit } = prepared;
  if (entry.input.type !== "text" || !evidence) throw new LocalError(rebuild);
  if (typeof text !== "string" || text.length > limit)
    throw new LocalError("Text exceeds the input limit.");
  signal?.throwIfAborted();
  // Disable Playwright protocol logging in this process before loading it.
  delete process.env.DEBUG;
  delete process.env.PWDEBUG;
  const { openOfflineBrowser } =
    await import("../../scripts/offline-browser.mjs");
  const { browser, page } = await openOfflineBrowser(sdkBytes).catch(() => {
    throw new LocalError(
      "Could not start the offline browser. Check the Playwright installation.",
    );
  });
  // Closing this single-use browser also terminates its worker.
  const cancel = () => {
    void browser.close().catch(() => {});
  };
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    signal?.throwIfAborted();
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
    signal?.throwIfAborted();
    // Keep input out of all verification and error paths.
    const result = await verified
      .evaluate(({ sdk, tool }, text) => sdk.run(tool, { text }), text)
      .catch(() => {
        throw new LocalError(
          "Utility failed. Check input size and execution limits.",
        );
      });
    if (typeof result !== "string")
      throw new LocalError("Expected text output.");
    return result;
  } finally {
    signal?.removeEventListener("abort", cancel);
    await browser.close();
  }
}
