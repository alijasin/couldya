import {
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import { discoveryEntry, packageSchema, parsePackage } from "@couldya/protocol";
import { createHash } from "node:crypto";
import { runnerDigest } from "./runner-build.ts";
import { reviewedListings } from "./review.mjs";
import { prepareTaskPage } from "@couldya/sdk/tasks";
import proposals from "./tasks.json" with { type: "json" };
import reviews from "./reviews.json" with { type: "json" };
const root = new URL("./", import.meta.url);
const api = new URL("./generated/api/v1/", root);
const sdkSha256 = createHash("sha256")
  .update(readFileSync(new URL("sdk.js", api)))
  .digest("hex");
const tools = readdirSync(root)
  .filter((name) => name.endsWith(".couldya.json"))
  .sort()
  .map((name) => {
    const tool = parsePackage(readFileSync(new URL(name, root), "utf8"));
    if (name !== tool.id + ".couldya.json")
      throw Error("Mismatched ID in " + name);
    return tool;
  });
const listings = await reviewedListings(tools, reviews);
writeFileSync(
  new URL("catalog.json", api),
  JSON.stringify({ version: 1, sdkSha256, tools, listings }, null, 2) + "\n",
);
mkdirSync(new URL("manifests/", api), { recursive: true });
const entries = tools.map((tool) => {
  const raw = JSON.stringify(tool);
  const entry = discoveryEntry(
    tool,
    createHash("sha256").update(raw).digest("hex"),
  );
  writeFileSync(new URL(entry.manifest, api), raw);
  return entry;
});
const tasks = proposals.map((raw) => prepareTaskPage(raw, tools));
if (
  new Set(tasks.map((t) => t.slug)).size !== tasks.length ||
  new Set(tasks.map((t) => t.route)).size !== tasks.length
)
  throw Error("Duplicate task page or destination.");
writeFileSync(
  new URL("tasks.json", api),
  JSON.stringify(tasks, null, 2) + "\n",
);
const discovery = {
  version: 1,
  runnerBuild: runnerDigest(),
  execution: {
    runtime: "browser",
    local: true,
    network: false,
    feeRequired: false,
  },
  links: {
    catalog: "./catalog.json",
    tasks: "./tasks.json",
    skill: "./SKILL.md",
    mcp: "./onlyfuncs-mcp.tgz",
    sdk: "./sdk.js",
    schema: "./package.schema.json",
    examples: "./examples.json",
    quality: "./quality.json",
    client: "./example.html",
    integrity: "./integrity.json",
  },
  sdkSha256,
  tools: entries,
  listings,
};
writeFileSync(new URL("discovery.json", api), JSON.stringify(discovery) + "\n");
writeFileSync(
  new URL("integrity.json", api),
  JSON.stringify({
    algorithm: "SHA-256",
    encoding: "lowercase hexadecimal",
    sdkSha256: "Hash the exact sdk.js bytes.",
    manifestSha256:
      "Hash UTF-8 bytes of JSON.stringify(validateTool(tool)). The published individual manifest already contains exactly those bytes. Do not hash a re-formatted copy.",
    verification:
      "Use verifyManifest(entry, raw) to check a selection. Reject mismatches and refresh discovery. Evidence must match the ID, version, manifest, SDK and runner. A matching digest does not identify a publisher.",
  }) + "\n",
);
// Unchecked builds must never carry evidence over from an earlier run.
writeFileSync(new URL("quality.json", api), "null\n");
writeFileSync(
  new URL("package.schema.json", api),
  JSON.stringify(packageSchema(), null, 2) + "\n",
);
copyFileSync(
  new URL("../docs/example.html", root),
  new URL("example.html", api),
);
const examples = new Map(
  Object.entries(
    JSON.parse(readFileSync(new URL("examples.json", root), "utf8")),
  ),
);
for (const tool of tools) {
  if (tool.recipe.kind === "function")
    examples.set(tool.id, tool.recipe.examples[0]);
}
writeFileSync(
  new URL("examples.json", api),
  JSON.stringify(Object.fromEntries(examples), null, 2) + "\n",
);
