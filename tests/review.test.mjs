import assert from "node:assert/strict";
import test from "node:test";
import { validateTool } from "@couldya/protocol";
import { manifestSha256 } from "@couldya/sdk/catalog";
import { reviewedListings } from "../registry/review.mjs";
import reviews from "../registry/reviews.json" with { type: "json" };
import original from "../registry/volunteer-groups.couldya.json" with { type: "json" };

const tool = validateTool(original);
const record = reviews.find((r) => r.id === tool.id);
test("listing requires a separate approval, exact pin and independent cases", async () => {
  for (const invalid of [
    [],
    [record, record],
    [{ ...record, consent: false }],
    [{ ...record, tests: [] }],
    [{ ...record, tests: tool.recipe.examples }],
    [{ ...record, tests: [{ ...record.tests[0], values: {} }] }],
  ]) {
    await assert.rejects(reviewedListings([tool], invalid));
  }
  await assert.rejects(
    reviewedListings(
      [{ ...tool, recipe: { ...tool.recipe, source: "return 'changed';" } }],
      [record],
    ),
    /stale/,
  );
});

test("remixes retain an exact reviewed parent and do not expose review inputs", async () => {
  const child = { ...tool, id: "other-groups" };
  const remixOf = { id: tool.id, manifestSha256: record.manifestSha256 };
  const next = {
    ...record,
    id: child.id,
    credit: "Another author",
    manifestSha256: await manifestSha256(child),
    remixOf,
  };
  const tools = [tool, child];
  assert.deepEqual((await reviewedListings(tools, [record, next]))[1], {
    id: child.id,
    credit: next.credit,
    keywords: next.keywords,
    manifestSha256: next.manifestSha256,
    remixOf,
  });
  await assert.rejects(reviewedListings(tools, [next, record]), /parent/);
  await assert.rejects(
    reviewedListings(tools, [
      record,
      { ...next, remixOf: { ...remixOf, manifestSha256: next.manifestSha256 } },
    ]),
    /parent/,
  );
});
