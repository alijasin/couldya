import {
  discoveryEntry,
  listingSchema,
  type Listing,
  parsePackage,
  reportSchema,
  validateTool,
  type Tool,
} from "@couldya/protocol";

declare const __COULDYA_RUNNER_BUILD__: string;
// Other bundlers can still use the SDK without claiming our runner identity.
export const runnerBuild =
  typeof __COULDYA_RUNNER_BUILD__ === "string"
    ? __COULDYA_RUNNER_BUILD__
    : null;

export async function manifestSha256(tool: Tool) {
  const bytes = new TextEncoder().encode(JSON.stringify(validateTool(tool)));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

// Compare the bounded shape derived from the validated tool. JSON object key
// order is immaterial, but arrays (including encoder preference) are ordered.
function matchesEntry(expected: unknown, actual: unknown): boolean {
  if (expected === actual) return true;
  if (
    !expected ||
    typeof expected !== "object" ||
    !actual ||
    typeof actual !== "object"
  )
    return false;
  if (Array.isArray(expected)) {
    return (
      Array.isArray(actual) &&
      actual.length === expected.length &&
      expected.every((value, i) => matchesEntry(value, actual[i]))
    );
  }
  return (
    !Array.isArray(actual) &&
    Object.keys(expected).length === Object.keys(actual).length &&
    Object.entries(expected).every(
      ([key, value]) =>
        Object.hasOwn(actual, key) &&
        matchesEntry(value, (actual as Record<string, unknown>)[key]),
    )
  );
}

/** Verify a supplied v1 manifest locally. No retrieval, storage or execution. */
export async function verifyManifest(
  entry: unknown,
  raw: string,
): Promise<Tool> {
  if (typeof raw !== "string") throw Error("Expected manifest JSON text.");
  const tool = parsePackage(raw);
  if (!globalThis.crypto?.subtle)
    throw Error("Manifest verification requires Web Crypto.");
  // Keep the selection fixed while Web Crypto computes the digest.
  const selected = structuredClone(entry);
  const expected = discoveryEntry(tool, await manifestSha256(tool));
  if (!matchesEntry(expected, selected))
    throw Error("Manifest does not match the discovery entry.");
  return tool;
}

const prefix = "couldya:v1:";
export type CatalogSearch = {
  query?: string;
  input?: "text" | "image" | "form";
};

/** Filter discovery entries or manifests in order, without loading recipes. */
export function searchMetadata<
  T extends Pick<Tool, "id" | "name" | "description">,
>(entries: readonly T[], query = "", listings: readonly Listing[] = []): T[] {
  if (typeof query !== "string") throw Error("Expected a text query.");
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const keywords = new Map(listings.map((l) => [l.id, l.keywords?.join(" ")]));
  return entries.filter(({ name, id, description }) => {
    const metadata = [name, id, description, keywords.get(id)]
      .join(" ")
      .toLowerCase();
    return terms.every((term) => metadata.includes(term));
  });
}

/** Match verified manifest evidence against an independently supplied build. */
export async function qualityForBuild(
  tool: Tool,
  evidence: unknown,
  build: { runnerBuild: unknown; sdkSha256: unknown },
) {
  if (!globalThis.crypto?.subtle) return null;
  const { runnerBuild, sdkSha256 } = build;
  const parsed = reportSchema.safeParse(evidence);
  if (
    !parsed.success ||
    parsed.data.runnerBuild !== runnerBuild ||
    parsed.data.sdkSha256 !== sdkSha256
  )
    return null;
  const matches = parsed.data.results.filter((entry) => entry.id === tool.id);
  const result = matches[0];
  if (
    matches.length !== 1 ||
    result.version !== tool.version ||
    result.manifestSha256 !== (await manifestSha256(tool))
  )
    return null;
  return {
    ...result,
    browser: parsed.data.browser,
    runnerBuild: parsed.data.runnerBuild,
    sdkSha256: parsed.data.sdkSha256,
  };
}

export function createCatalog(
  data: unknown,
  options: { storage?: () => Storage } = {},
) {
  if (
    !data ||
    typeof data !== "object" ||
    !("version" in data) ||
    data.version !== 1 ||
    !("tools" in data) ||
    !Array.isArray(data.tools)
  )
    throw Error("Expected a v1 catalog.");
  const shared = new Map<string, Tool>();
  const sdkSha256 = "sdkSha256" in data ? data.sdkSha256 : undefined;
  for (const entry of data.tools) {
    const tool = validateTool(entry);
    if (shared.has(tool.id)) throw Error("Duplicate utility ID: " + tool.id);
    shared.set(tool.id, tool);
  }
  const listings =
    "listings" in data ? listingSchema.array().parse(data.listings) : [];
  function storage() {
    if (!options.storage) throw Error("Local storage is not enabled.");
    return options.storage();
  }
  function listLocal() {
    if (!options.storage) return [];
    const store = storage();
    const tools: Tool[] = [];
    for (const key of Object.keys(store)) {
      if (!key.startsWith(prefix)) continue;
      const raw = store.getItem(key);
      if (!raw) continue;
      try {
        const tool = parsePackage(raw);
        if (key === prefix + tool.id && !shared.has(tool.id)) tools.push(tool);
      } catch {
        /* Ignore corrupted entries without hiding valid tools. */
      }
    }
    return tools;
  }
  function list(local = listLocal()) {
    return [
      ...Array.from(shared.values(), (t) => structuredClone(t)),
      ...local.filter((t) => !shared.has(t.id)),
    ];
  }
  function search(
    { query = "", input }: CatalogSearch = {},
    local = listLocal(),
  ) {
    if (
      input !== undefined &&
      input !== "text" &&
      input !== "image" &&
      input !== "form"
    )
      throw Error("Expected text, image or form input.");
    return searchMetadata(
      list(local),
      query,
      listings.filter((l) => shared.has(l.id)),
    ).filter((tool) => {
      const type =
        tool.recipe.kind === "image"
          ? "image"
          : tool.recipe.kind === "function"
            ? "form"
            : "text";
      return !input || input === type;
    });
  }
  function get(id: string) {
    const found = shared.get(id) ?? listLocal().find((tool) => tool.id === id);
    if (!found) throw Error("Unknown utility: " + id);
    return structuredClone(found);
  }
  async function quality(tool: Tool, evidence: unknown) {
    const original = shared.get(tool.id);
    if (!original || JSON.stringify(original) !== JSON.stringify(tool))
      return null;
    return qualityForBuild(original, evidence, { runnerBuild, sdkSha256 });
  }
  function edit(tool: Tool, previous?: Tool) {
    if (shared.has(tool.id))
      throw Error("This ID belongs to a shared utility. Use another ID.");
    const store = storage();
    const key = prefix + tool.id;
    if (store.getItem(key) !== (previous ? JSON.stringify(previous) : null))
      throw Error("The catalog changed. Refresh and retry.");
    return { store, key };
  }
  function publishLocal(entry: Tool, previous?: Tool) {
    const tool = validateTool(entry);
    const { store, key } = edit(tool, previous);
    store.setItem(key, JSON.stringify(tool));
  }
  function removeLocal(tool: Tool) {
    const { store, key } = edit(tool, tool);
    store.removeItem(key);
  }
  return {
    list,
    search,
    get,
    quality,
    isShared: (id: string) => shared.has(id),
    listLocal,
    publishLocal,
    removeLocal,
  };
}
