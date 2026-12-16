import { test } from "node:test";
import assert from "node:assert/strict";
import { manifestSha256 as digest, qualityForBuild } from "@couldya/sdk/catalog";
import original from "../registry/volunteer-groups.couldya.json" with { type: "json" };

test("v1 evidence retains its checks and only groups a complete labeled sequence", async () => {
  const tool = structuredClone(original);
  tool.recipe.examples[0].name = "Review · still an author example";
  const { id, version } = tool;
  const build = { runnerBuild: "1".repeat(64), sdkSha256: "2".repeat(64) };
  const manifestSha256 = await digest(tool);
  const names = tool.recipe.examples.map((e) => e.name);
  const checks = [
    ...names.map((n) => "Author · " + n),
    "Review · Other case",
  ].map((name) => ({ name, passed: true }));
  const evidence = {
    version: 1,
    ...build,
    browser: "test",
    results: [{ id, version, manifestSha256, checks }],
  };
  const result = await qualityForBuild(tool, evidence, build);
  assert.deepEqual(result.checks, checks);
  assert.deepEqual(result.groups, [
    { origin: "author", names },
    { origin: "review", names: ["Other case"] },
  ]);
  checks[0].name = "Review · unexpected label";
  const legacy = await qualityForBuild(tool, evidence, build);
  assert.deepEqual(legacy.groups, [
    { origin: "build", names: checks.map((c) => c.name) },
  ]);
  assert.equal(
    await qualityForBuild({ ...tool, description: "Changed" }, evidence, build),
    null,
  );
  assert.equal(
    await qualityForBuild(tool, evidence, {
      ...build,
      runnerBuild: "0".repeat(64),
    }),
    null,
  );
});
