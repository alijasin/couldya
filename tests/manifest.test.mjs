import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { discoveryEntry, maxPackage, parsePackage } from "@couldya/protocol";
import { manifestSha256, verifyManifest } from "../packages/sdk/catalog.ts";

const raw = readFileSync("registry/word-counter.couldya.json", "utf8");
const tool = parsePackage(raw);
const entry = discoveryEntry(tool, await manifestSha256(tool));

test("verification tolerates JSON formatting and reordered object keys", async () => {
  const reverse = (value) =>
    Object.fromEntries(Object.entries(value).reverse());
  const formatted = JSON.stringify(reverse(tool), null, 4);
  assert.deepEqual(
    await verifyManifest(
      reverse({ ...entry, input: reverse(entry.input) }),
      formatted,
    ),
    tool,
  );
});

test("reject altered discovery metadata even when the content hash matches", async () => {
  for (const patch of [
    { id: "another-tool" },
    { version: "9.0.0" },
    { description: "Different description" },
    { kind: "text" },
    { permissions: ["network"] },
    { input: { ...entry.input, maxCodeUnits: 1 } },
    { output: { type: "image" } },
    { manifest: "./manifests/another-tool.json" },
    { manifestSha256: "0".repeat(64) },
  ]) {
    await assert.rejects(
      verifyManifest({ ...entry, ...patch }, raw),
      /does not match/,
    );
  }
  await assert.rejects(verifyManifest(null, raw), /does not match/);
});

test("reject a changed script with identical metadata and invalid package data", async () => {
  const changed = {
    ...tool,
    recipe: { kind: "script", source: "return text;" },
  };
  await assert.rejects(
    verifyManifest(entry, JSON.stringify(changed)),
    /does not match/,
  );
  await assert.rejects(
    verifyManifest(entry, " ".repeat(maxPackage) + raw),
    /16 KB/,
  );
  await assert.rejects(verifyManifest(entry, "{"), /Invalid JSON/);
  await assert.rejects(
    verifyManifest(
      entry,
      JSON.stringify({ ...tool, permissions: ["network"] }),
    ),
    /No extra permissions/,
  );
});

test("the selected entry cannot change during asynchronous verification", async () => {
  const stale = { ...entry, manifestSha256: "0".repeat(64) };
  const pending = verifyManifest(stale, raw);
  stale.manifestSha256 = entry.manifestSha256;
  await assert.rejects(pending, /does not match/);
});

test("image output format order must match the selected manifest", async () => {
  const image = readFileSync("registry/image-converter.couldya.json", "utf8");
  const manifest = parsePackage(image);
  const advertised = discoveryEntry(manifest, await manifestSha256(manifest));
  assert.deepEqual(await verifyManifest(advertised, image), manifest);
  advertised.output.formats.reverse();
  await assert.rejects(verifyManifest(advertised, image), /does not match/);
});
