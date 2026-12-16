import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createFunction,
  editChoice,
  parseFunction,
} from "@couldya/sdk/functions";
import { describeTool, validateValues, parsePackage } from "@couldya/protocol";
import { manifestSha256 } from "@couldya/sdk/catalog";

const base = parsePackage(
  readFileSync("registry/examples/label-planner.couldya.json", "utf8"),
);
const { fields, examples } = base.recipe;
const make = (patch) =>
  createFunction({ ...base, recipe: { ...base.recipe, ...patch } });

test("function links and hashes bind fields, examples and implementation", async () => {
  const { tool, hash } = make({ source: 'return "♥";' });
  assert.deepEqual(parseFunction(hash), tool);
  const info = describeTool(tool);
  assert.deepEqual(info.input.fields, fields);
  assert.equal(info.input.type, "form");
  assert.doesNotMatch(JSON.stringify(info), /Market|♥|expected/);
  const pin = await manifestSha256(base);
  for (const patch of [
    { source: 'return "ok";' },
    { fields: fields.slice().reverse() },
    { examples: examples.slice(1) },
  ]) {
    assert.notEqual(await manifestSha256(make(patch).tool), pin);
  }
  for (const h of [
    "#/function",
    hash + "#",
    hash + "=",
    hash + "?input=123",
    hash.replace("/v1/", "/v2/"),
    "#/function/v1/" + "a".repeat(22000),
    "#/function/v1/" +
      Buffer.from(
        JSON.stringify({ ...base, permissions: ["network"] }),
      ).toString("base64url"),
  ]) {
    assert.throws(() => parseFunction(h), /invalid/);
  }
});

test("reject malformed fields, permissions and examples before execution", () => {
  for (const patch of [
    { source: "" },
    { fields: [] },
    { fields: [...fields, fields[0]] },
    { fields: Array(13).fill(fields[0]) },
    { fields: [{ ...fields[0], type: "html" }] },
    { fields: [{ ...fields[0], key: "constructor" }] },
    {
      fields: fields.map((f) =>
        f.type === "number" ? { ...f, min: 3, max: 1 } : f,
      ),
    },
    {
      fields: fields.map((f) =>
        f.type === "choice" ? { ...f, options: ["8", "8", "24"] } : f,
      ),
    },
    { examples: [] },
    { examples: Array(6).fill(examples[0]) },
    { examples: [{ ...examples[0], values: {} }] },
    { examples: [{ ...examples[0], expected: "a".repeat(17000) }] },
    { permissions: ["files"] },
    { source: "return 1;", url: "https://example.invalid" },
  ])
    assert.throws(() => make(patch));
  assert.throws(() => createFunction({ ...base, permissions: ["files"] }));
  assert.throws(() =>
    createFunction({
      ...base,
      recipe: { kind: "script", source: "return text;" },
    }),
  );
});

test("form values require exact primitive types, bounds, choices and own keys", () => {
  const original = examples[0].values;
  assert.deepEqual(validateValues(fields, original), original);
  for (const patch of [
    { extra: 0 },
    { extra: "false" },
    { count: NaN },
    { count: Infinity },
    { count: 0 },
    { count: "50" },
    { count: 1000001 },
    { layout: "9" },
    { project: {} },
    { project: "a".repeat(200001) },
    { unknown: 1 },
  ]) {
    assert.throws(() => validateValues(fields, { ...original, ...patch }));
  }
  assert.throws(() => validateValues(fields, Object.create(original)));
  assert.throws(() =>
    validateValues([fields[0], { ...fields[0], key: "other" }], {
      project: "a".repeat(150000),
      other: "b".repeat(60000),
    }),
  );
});

test("choice edits validate the whole package without mutating the parent or rewriting examples", () => {
  const original = make({});
  const added = editChoice(original.tool, "layout", " 20 ");
  assert.deepEqual(added.tool.recipe.fields[2].options, [
    "8",
    "12",
    "24",
    "30",
    "20",
  ]);
  assert.deepEqual(added.tool.recipe.examples, examples);
  assert.deepEqual(parseFunction(original.hash), original.tool);
  assert.deepEqual(parseFunction(added.hash), added.tool);
  assert.notEqual(added.hash, original.hash);
  assert.deepEqual(
    editChoice(base, "layout", "20", "12").tool.recipe.fields[2].options,
    ["8", "20", "24", "30"],
  );
  assert.throws(
    () => editChoice(base, "layout", "20", "24"),
    /#1 .*Partial sheet/,
  );
  assert.throws(() => editChoice(base, "layout", "20", "99"), /existing/);
  assert.throws(() => editChoice(base, "count", "20"), /field/);
  assert.throws(() => editChoice(base, "layout", " 12 "), /exists/);
  for (const bad of [" ", "a".repeat(65), "bad\noption"])
    assert.throws(() => editChoice(base, "layout", bad));
  const invalid = structuredClone(base);
  invalid.recipe.fields[2].options[2] = "20";
  assert.throws(
    () => parsePackage(JSON.stringify(invalid)),
    /#1 .*Partial sheet.*layout/,
  );
  const full = structuredClone(base);
  full.recipe.fields[2].options.push(
    ...Array.from({ length: 12 }, (_, i) => "size" + i),
  );
  assert.throws(() => editChoice(full, "layout", "20"), /16 options/);
});
