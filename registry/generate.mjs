import {
  readdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import { packageSchema, parsePackage } from "@couldya/protocol";
import { createHash } from "node:crypto";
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
