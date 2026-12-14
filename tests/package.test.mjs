import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { parsePackage } from "@couldya/protocol";
import { transform } from "../packages/engine/job.ts";
const base = parsePackage(
  readFileSync("registry/examples/text-cleaner.couldya.json", "utf8"),
);
test("strict packages reject extra privileges, unknown code, invalid inputs and oversized files", () => {
  for (const patch of [
    { schema: 2 },
    { permissions: ["network"] },
    { script: "alert(1)" },
    { id: "../bad" },
    { recipe: { kind: "image", formats: ["gif"], quality: 90 } },
    { recipe: { kind: "text", steps: ["fetch"] } },
    { recipe: { kind: "script", source: "" } },
    { recipe: { kind: "script", source: "return text;", network: true } },
    {
      recipe: { kind: "script", source: "return text;" },
      permissions: ["network"],
    },
    { version: "v2" },
  ]) {
    assert.throws(() => parsePackage(JSON.stringify({ ...base, ...patch })));
  }
  assert.throws(() => parsePackage(" ".repeat(16385)));
  assert.throws(() => parsePackage("{"));
});
test("text recipes compose in order", () => {
  assert.equal(transform(" c \r\n\n a\nc", base.recipe.steps), "c\na");
  assert.equal(
    transform("b\nA\na", ["lowercase", "unique", "sort", "uppercase"]),
    "A\nB",
  );
});
test("catalog entries and examples have valid manifests with matching IDs", () => {
  for (const folder of ["registry", "registry/examples"]) {
    for (const name of readdirSync(folder).filter((n) =>
      n.endsWith(".couldya.json"),
    )) {
      const tool = parsePackage(readFileSync(folder + "/" + name, "utf8"));
      assert.equal(name, tool.id + ".couldya.json");
    }
  }
});
