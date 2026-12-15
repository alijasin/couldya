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
writeFileSync(
  new URL("catalog.json", api),
  JSON.stringify({ version: 1, sdkSha256, tools }, null, 2) + "\n",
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
    sdk: "./sdk.js",
    schema: "./package.schema.json",
    examples: "./examples.json",
    quality: "./quality.json",
    client: "./example.html",
  },
  sdkSha256,
  tools: entries,
};
writeFileSync(new URL("discovery.json", api), JSON.stringify(discovery) + "\n");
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
copyFileSync(new URL("examples.json", root), new URL("examples.json", api));
