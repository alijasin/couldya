import test from "node:test";
import assert from "node:assert/strict";
import { describeTool, validateTool } from "@couldya/protocol";
import { imageRecipe, parseImageRecipe } from "../packages/sdk/imageRecipe.ts";
import { encodeImage } from "../packages/engine/encode.ts";
import { imageLayout } from "../packages/engine/geometry.ts";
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

test("v2 settings survive sharing and cannot request unbounded canvases or hidden fields", () => {
  for (const recipe of [
    imageRecipe("png"),
    imageRecipe("jpeg", 100, {
      resize: { width: 400, height: 500, mode: "pad" },
    }),
    imageRecipe("webp", undefined, {
      quality: 75,
      resize: { width: 16384, height: 1, mode: "fit" },
    }),
    imageRecipe("webp", 20000, {
      quality: 100,
      resize: { width: 5000, height: 5000, mode: "crop", x: 100, y: 0 },
    }),
  ]) {
    assert.deepEqual(parseImageRecipe(recipe.hash), recipe);
    assert.deepEqual(describeTool(recipe.tool).output.resize, recipe.resize);
  }
  for (const suffix of [
    "png/any/90/original",
    "jpeg/any/auto/0x10/fit",
    "webp/any/auto/16385x1/pad",
    "jpeg/100/auto/5001x5000/pad",
    "jpeg/any/auto/10x20/crop/1/101",
    "webp/1/auto/10x20/crop",
    "png/12/auto/10x20/fit/0/0",
    "jpeg/10/auto/original",
    "jpeg/any/auto/1x2/pad?file=test",
    "webp/any/auto/10x5/stretch",
  ])
    assert.throws(() => parseImageRecipe("#/image/v2/" + suffix));
  const { tool } = imageRecipe("png", 5);
  assert.throws(() =>
    validateTool({
      ...tool,
      recipe: {
        ...tool.recipe,
        resize: { width: 9999, height: 9999, mode: "pad" },
      },
    }),
  );
});

test("preserve aspect ratio across portrait and landscape, including very narrow boxes", () => {
  const fit = imageLayout(1200, 600, { mode: "fit", width: 400, height: 500 });
  assert.deepEqual([fit.width, fit.height], [400, 200]);
  const small = imageLayout(10, 20, { mode: "fit", width: 400, height: 500 });
  assert.deepEqual([small.width, small.height], [10, 20]);
  const thin = imageLayout(1000, 1, { mode: "fit", width: 1, height: 1 });
  assert.deepEqual([thin.width, thin.height], [1, 1]);
  const bottom = imageLayout(400, 800, {
    mode: "crop",
    width: 200,
    height: 200,
    x: 50,
    y: 100,
  });
  assert.deepEqual(
    [bottom.sx, bottom.sy, bottom.sw, bottom.sh],
    [0, 400, 400, 400],
  );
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
