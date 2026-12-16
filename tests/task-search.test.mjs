import test from "node:test";
import assert from "node:assert/strict";
import {
  searchTasks,
  searchMetadata,
  createCatalog,
} from "@couldya/sdk/catalog";
import image from "../registry/image-converter.couldya.json" with { type: "json" };
const entries = [image];
const catalog = createCatalog({ version: 1, tools: entries });

test("task search recognizes new dimensions and preserves literal priority", () => {
  for (const query of [
    "resize picture to 317 × 192 px",
    "make a picture 317x192",
    "please resize my photo to 317 by 192 pixels",
  ]) {
    const found = searchTasks(entries, query);
    assert.deepEqual(found.dimensions, { width: 317, height: 192 });
    assert.deepEqual(found.matches, entries);
    assert.deepEqual(found, catalog.searchTasks({ query }));
    assert.deepEqual(searchMetadata(entries, query), []);
    assert.deepEqual(catalog.search({ query }), []);
  }
  const exact = { ...image, id: "picture", name: "Picture" };
  assert.deepEqual(searchTasks([...entries, exact], "picture").matches, [
    exact,
  ]);
});
test("unsupported qualifiers and invalid dimensions do not produce task suggestions", () => {
  for (const query of [
    "make a picture 0x300",
    "picture 17000x1",
    "picture 6000x6000",
    "picture 300x300 or 200x200",
    "picture 300x300 gif",
    "make a vector picture",
    "book a hotel",
    "please",
    "300x300",
    "picture without cropping",
    "picture 300x300 under 1 KB",
  ]) {
    assert.equal(searchTasks(entries, query).matchedBy, "none", query);
  }
});

test("task search checks direction before both matching paths without changing keyword search", () => {
  const forward = {
    id: "export",
    name: "TSV to XML",
    description: "Convert tabular data",
  };
  const reverse = {
    id: "import",
    name: "XML to TSV",
    description: "Convert tabular data",
  };
  const both = [forward, reverse];
  for (const query of [
    "XML to TSV",
    "convert my XML into TSV",
    "please convert XML to TSV?",
  ]) {
    assert.deepEqual(searchTasks(both, query).matches, [reverse], query);
    assert.deepEqual(searchTasks([forward], query).matches, [], query);
  }
  assert.deepEqual(searchTasks(both, "TSV to XML").matches, [forward]);
  assert.deepEqual(searchTasks(both, "XML TSV").matches, both);
  assert.deepEqual(searchMetadata(both, "XML to TSV"), both);
  assert.deepEqual(
    searchTasks(both, "convert my XML into compressed TSV").matches,
    [],
  );
});
