import test from "node:test";
import assert from "node:assert/strict";
import { describeTool, validateTool } from "@couldya/protocol";
import { imageRecipe, parseImageRecipe } from "../packages/sdk/imageRecipe.ts";
import { encodeImage } from "../packages/engine/encode.ts";
import { manifestSha256 } from "../packages/sdk/catalog.ts";

test("recipe links round-trip only a version, encoder and whole decimal KB limit", async () => {
  for (const format of ["jpeg", "webp"]) {
    for (const n of [1, 200, 20000]) {
      const recipe = imageRecipe(format, n);
      assert.equal(recipe.hash, "#/image/v1/" + format + "/" + n);
      assert.deepEqual(parseImageRecipe(recipe.hash), recipe);
      assert.equal(describeTool(recipe.tool).output.maxOutputKB, n);
      assert.deepEqual(recipe.tool.permissions, []);
      assert.deepEqual(recipe.tool.recipe.formats, [format]);
    }
  }
  const { tool } = imageRecipe("jpeg", 200);
  const changed = { ...tool, recipe: { ...tool.recipe, maxOutputKB: 201 } };
  assert.notEqual(await manifestSha256(tool), await manifestSha256(changed));
  for (const limit of [0, -1, 0.1, "10", null, 20001, Infinity]) {
    assert.throws(() => imageRecipe("jpeg", limit));
    assert.throws(() =>
      validateTool({ ...tool, recipe: { ...tool.recipe, maxOutputKB: limit } }),
    );
  }
  assert.throws(() => imageRecipe("script", 1));
  for (const path of [
    "v2/jpeg/10",
    "v1/png/1",
    "v1/jpeg/00",
    "v1/jpeg/01",
    "v1/webp/1.5",
    "v1/webp/20001",
    "v1/jpeg/10?text=test",
    "v1/jpeg/10/",
    "v1/jpeg/1%0a",
    "v1/script/1",
    "v1/webp/" + "9".repeat(50000),
  ]) {
    assert.throws(() => parseImageRecipe("#/image/" + path), /Invalid/);
  }
});

test("cap is inclusive, search bounded and target misses fail closed", async () => {
  const attempts = [];
  const canvas = {
    async convertToBlob({ type, quality }) {
      const q = Math.round(quality * 100);
      attempts.push(q);
      return new Blob([new Uint8Array(100 * q)], { type });
    },
  };
  for (const kb of [1, 5, 9, 10]) {
    attempts.length = 0;
    const blob = await encodeImage(canvas, "jpeg", 100, kb);
    assert.equal(blob.size, kb * 1000);
    assert.ok(attempts.length <= 9);
    if (kb === 10) assert.deepEqual(attempts, [100]);
  }
  attempts.length = 0;
  assert.equal((await encodeImage(canvas, "webp", 55)).size, 5500);
  assert.deepEqual(attempts, [55]);
  await assert.rejects(
    encodeImage(canvas, "png", 90, 1),
    /original dimensions/,
  );
  const huge = {
    convertToBlob: () => new Blob(["a".repeat(1001)], { type: "image/jpeg" }),
  };
  await assert.rejects(
    encodeImage(huge, "jpeg", 100, 1),
    /original dimensions/,
  );
  await assert.rejects(encodeImage(huge, "webp", 100, 1), /cannot encode/);
});
