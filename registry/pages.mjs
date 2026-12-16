import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { validateTool } from "@couldya/protocol";
import { renderDirectory, renderPage } from "./page.mjs";

const root = new URL("../dist/", import.meta.url);
const read = (file) => readFileSync(new URL(file, root), "utf8");
const shell = read("index.html");
const { tools, listings } = JSON.parse(read("api/v1/catalog.json"));
const examples = JSON.parse(read("api/v1/examples.json"));
const tasks = JSON.parse(read("api/v1/tasks.json"));
const urls = [];
const base = "https://alijasin.github.io/couldya/";
for (const entry of tools) {
  const tool = validateTool(entry);
  const example = examples[tool.id];
  if (
    !example ||
    (tool.recipe.kind === "image"
      ? !tool.recipe.formats.includes(example.format)
      : tool.recipe.kind === "function"
        ? !example.values
        : typeof example.text !== "string")
  )
    throw Error("Missing or incompatible example for " + tool.id);
  const path = "tools/" + tool.id + "/";
  const url = base + path;
  const dir = new URL(path, root);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    new URL("index.html", dir),
    renderPage(
      shell,
      tool,
      example,
      url,
      listings.find((l) => l.id === tool.id),
    ),
  );
  urls.push(`  <url><loc>${url}</loc></url>`);
}
for (const task of tasks) {
  const tool = tools.find((t) => t.id === task.toolId);
  const url = base + task.path;
  const dir = new URL(task.path, root);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    new URL("index.html", dir),
    renderPage(
      shell,
      tool,
      examples[tool.id],
      url,
      listings.find((l) => l.id === tool.id),
      task,
    ),
  );
  urls.push(`  <url><loc>${url}</loc></url>`);
}
writeFileSync(
  new URL("index.html", root),
  renderDirectory(shell, tools, tasks),
);
writeFileSync(
  new URL("sitemap.xml", root),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`,
);
