import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { renderPage } from "../registry/page.mjs";

test("public HTML renders package metadata and examples as literal text", () => {
  const shell = readFileSync("apps/web/index.html", "utf8");
  const html = renderPage(
    shell,
    {
      id: "sample",
      version: "1.0.0",
      name: "</title><b>hello</b>",
      description: '"><img src=x> $&',
    },
    { text: "</pre><script>1</script>", expected: "a & b" },
    "https://example.test/tools/sample/",
  );
  assert.ok(html.includes("&lt;/title&gt;&lt;b&gt;hello&lt;/b&gt;"));
  assert.ok(html.includes("&quot;&gt;&lt;img src=x&gt; $&amp;"));
  assert.ok(html.includes("&lt;/pre&gt;&lt;script&gt;1&lt;/script&gt;"));
  assert.ok(html.includes("a &amp; b"));
  assert.doesNotMatch(html, /<img|<b>|<script>/);
});
