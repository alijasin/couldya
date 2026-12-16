import {
  discoveryEntry,
  functionCheckLabels,
  imageDimensions,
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

const aliases = new Map([
  ["picture", "photo"],
  ["pictures", "photo"],
  ["photos", "photo"],
  ["difference", "compare"],
  ["differences", "compare"],
  ["diff", "compare"],
  ["list", "lists"],
  ["team", "teams"],
  ["group", "groups"],
  ["divide", "split"],
  ["shrink", "compress"],
  ["minimise", "minify"],
  ["minimize", "minify"],
]);
const connectors = new Set(
  "a an the my me please to into in of for by with can you i want need".split(
    " ",
  ),
);
const imageTerms = new Set(
  "image photo resize crop jpg jpeg webp png".split(" "),
);

type Searchable = Pick<Tool, "id" | "name" | "description"> & {
  kind?: string;
  recipe?: { kind: string };
};

// An unordered keyword match can otherwise offer "A to B" for "B to A".
// Only infer direction from explicit single-word endpoints in a tool name.
function directionalCandidates<T extends Searchable>(
  entries: readonly T[],
  query: string,
) {
  if (typeof query !== "string") throw Error("Expected a text query.");
  const words: string[] = query.toLowerCase().match(/[\p{L}\d]+/gu) ?? [];
  if (!words.includes("to") && !words.includes("into")) return entries;
  return entries.filter(({ name }) => {
    const pair = /^([\p{L}\d]+)\s+(?:to|into)\s+([\p{L}\d]+)$/u.exec(
      name.toLowerCase(),
    );
    if (!pair || pair[1] === pair[2]) return true;
    const target = words.indexOf(pair[2]);
    const source = words.lastIndexOf(pair[1]);
    return (
      target < 0 ||
      source <= target ||
      !words.slice(target + 1, source).some((w) => w === "to" || w === "into")
    );
  });
}

// Match the whole request so unsupported qualifiers can't disappear.
function normalizeJsonTask(phrase: string) {
  const request = phrase
    .replace(/\s+/g, " ")
    .replace(/^(?:can you |could you )?(?:please )?/, "")
    .replace(/ please$/, "")
    .replace(/\b(?:my|this|the) json\b/, "json");
  if (
    /^(?:(?:pretty[ -]?print|beautify) json|make json readable)$/.test(request)
  )
    return "format json";
  if (request === "compact json" || request === "make json compact")
    return "minify json";
  return phrase;
}

/** Literal results win. Otherwise match every remaining English task word, locally. */
export function searchTasks<T extends Searchable>(
  entries: readonly T[],
  query = "",
  listings: readonly Listing[] = [],
) {
  const candidates = directionalCandidates(entries, query);
  const literal = searchMetadata(candidates, query, listings);
  const none = {
    matches: [] as T[],
    matchedBy: "none" as const,
    terms: [] as string[],
  };
  if (literal.length)
    return {
      matches: literal,
      matchedBy: "literal" as const,
      terms: [] as string[],
    };
  if (query.length > 512) return none;
  let dimensions: { width: number; height: number } | undefined;
  let phrase = normalizeJsonTask(
    query
      .trim()
      .toLowerCase()
      .replace(/[?.!]$/, ""),
  );
  const size = /\b(\d{1,5})\s*(?:x|×|by)\s*(\d{1,5})(?:\s*px)?\b/;
  const pair = phrase.match(size);
  if (pair) {
    dimensions = { width: Number(pair[1]), height: Number(pair[2]) };
    // Validate the request against the same pixel budget as the editor.
    if (!imageDimensions.safeParse(dimensions).success) return none;
    phrase = phrase.replace(size, " ").replace(/\b(?:make|pixels)\b/g, " ");
  }
  const words = phrase.split(/\s+/).filter((w) => w && !connectors.has(w));
  if (!words.length || words.some((w) => !/^\p{L}+$/u.test(w))) return none;
  const terms = [...new Set(words.map((w) => aliases.get(w) ?? w))];
  if (dimensions) {
    if (!terms.some((w) => imageTerms.has(w))) return none;
    if (!terms.includes("resize")) terms.push("resize");
  }
  const keywords = new Map(listings.map((l) => [l.id, l.keywords?.join(" ")]));
  const matches = candidates.filter((entry) => {
    if (dimensions && (entry.kind ?? entry.recipe?.kind) !== "image")
      return false;
    const metadata = [
      entry.name,
      entry.id,
      entry.description,
      keywords.get(entry.id),
    ].join(" ");
    const tokens = new Set(metadata.toLowerCase().match(/\p{L}+/gu));
    return terms.every((t) => tokens.has(t));
  });
  return matches.length
    ? {
        matches,
        matchedBy: "task" as const,
        terms,
        ...(dimensions && { dimensions }),
      }
    : none;
}

// Only split a complete recognized sequence. Author names themselves can
// contain arbitrary text, including a review label. Older reports still work.
function buildGroups(tool: Tool, checks: { name: string }[]) {
  const names = checks.map((c) => c.name);
  const unsplit = [{ origin: "build" as const, names }];
  if (tool.recipe.kind !== "function") return unsplit;
  const { author, review } = functionCheckLabels;
  const examples = tool.recipe.examples.map((e) => e.name);
  const reviewed = names.slice(examples.length);
  if (
    !examples.every((name, i) => names[i] === author + name) ||
    !reviewed.length ||
    reviewed.length > 5 ||
    !reviewed.every(
      (name) => name.startsWith(review) && name.length > review.length,
    )
  )
    return unsplit;
  return [
    { origin: "author" as const, names: examples },
    {
      origin: "review" as const,
      names: reviewed.map((name) => name.slice(review.length)),
    },
  ];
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
  const snapshot = validateTool(tool);
  const matches = parsed.data.results.filter(
    (entry) => entry.id === snapshot.id,
  );
  const result = matches[0];
  if (
    matches.length !== 1 ||
    result.version !== snapshot.version ||
    result.manifestSha256 !== (await manifestSha256(snapshot))
  )
    return null;
  return {
    ...result,
    scope: "build" as const,
    groups: buildGroups(snapshot, result.checks),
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
  function candidates(input: CatalogSearch["input"], local: Tool[]) {
    if (
      input !== undefined &&
      input !== "text" &&
      input !== "image" &&
      input !== "form"
    )
      throw Error("Expected text, image or form input.");
    return list(local).filter((tool) => {
      const type =
        tool.recipe.kind === "image"
          ? "image"
          : tool.recipe.kind === "function"
            ? "form"
            : "text";
      return !input || input === type;
    });
  }
  const sharedListings = listings.filter((l) => shared.has(l.id));
  function search(
    { query = "", input }: CatalogSearch = {},
    local = listLocal(),
  ) {
    return searchMetadata(candidates(input, local), query, sharedListings);
  }
  function taskSearch(
    { query = "", input }: CatalogSearch = {},
    local = listLocal(),
  ) {
    return searchTasks(candidates(input, local), query, sharedListings);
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
    searchTasks: taskSearch,
    get,
    quality,
    isShared: (id: string) => shared.has(id),
    listLocal,
    publishLocal,
    removeLocal,
  };
}
