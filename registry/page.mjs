function escape(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderDirectory(shell, tools, tasks = [], canonical) {
  if (canonical)
    shell = shell.replace(
      "</head>",
      () => `  <link rel="canonical" href="${escape(canonical)}" />\n  </head>`,
    );
  const links = tools.map(
    (t) =>
      `<li><a href="./tools/${escape(t.id)}/">${escape(t.name)}</a> · ${escape(t.description)}</li>`,
  );
  return shell.replace(
    '<div id="root"></div>',
    () => `<div id="root"><noscript>
    <main class="wrap"><h1>OnlyFuncs</h1>
    <p>Browse examples here. Enable JavaScript to run utilities locally.</p>
    ${tasks.length ? `<h2>Tasks</h2><ul>${tasks.map((t) => `<li><a href="./${escape(t.path)}">${escape(t.title)}</a></li>`).join("")}</ul><h2>Utilities</h2>` : ""}
    <ul>${links.join("\n")}</ul>
    <a href="./api/v1/discovery.json">Agent discovery</a> · <a href="https://github.com/alijasin/couldya#connect-a-local-agent-with-mcp">Connect an agent</a>
    </main></noscript></div>`,
  );
}

// Keep Vite's exact asset names and production CSP, including on project subpaths.
export function renderPage(shell, tool, example, url, listing, task) {
  const name = escape(task?.title ?? tool.name);
  const description = escape(task?.summary ?? tool.description);
  const input = escape(
    example.values
      ? JSON.stringify(example.values, null, 2)
      : (example.text ?? example.input),
  );
  const expected = escape(example.expected);
  const parent = listing?.remixOf;
  const byline = listing
    ? `<p>By ${escape(listing.credit)}${parent ? ` · Remixed from <a href="../${escape(parent.id)}/">${escape(parent.id)}</a>` : ""}</p>`
    : "";
  const guide = task
    ? `<h2>How it works</h2>
          <ol>${task.steps.map((step) => `<li>${escape(step)}</li>`).join("")}</ol>
          <p>Uses <a href="../../tools/${escape(tool.id)}/">${escape(tool.name)}</a>. The public link contains no input or results.</p>`
    : "";
  const body = `<div id="root" data-shared-id="${escape(tool.id)}"${task ? ` data-task="${escape(task.slug)}"` : ""}>
      <header><div class="wrap"><a class="brand" href="../../">OnlyFuncs</a>
        <a href="../../#/catalog">Catalog</a></div></header>
      <main class="wrap">
        <div class="head"><div><h1>${name}</h1>
          <p>${description}</p>${byline}<small>Version ${escape(tool.version)} · Runs locally in your browser</small>
        </div></div>
        <section class="panel">
          ${guide}
          ${
            task?.recipeHash
              ? ""
              : `<h2>Example</h2>
          <p>Input</p><pre>${input}</pre>
          <p>Expected output</p><pre>${expected}</pre>`
          }
          <noscript>Enable JavaScript to run this utility on your device.</noscript>
        </section>
        <p><a href="../../api/v1/catalog.json">JSON catalog</a> · <a href="../../api/v1/examples.json">Examples</a></p>
      </main>
    </div>`;
  const html = shell
    .replaceAll('"./assets/', '"../../assets/')
    .replace('"./api/v1/discovery.json"', '"../../api/v1/discovery.json"')
    .replace(
      /<meta\s+name="description"[^>]*>/,
      () => `<meta name="description" content="${description}" />`,
    )
    .replace(
      "<title>OnlyFuncs</title>",
      () =>
        `<title>${name} · OnlyFuncs</title>\n    <link rel="canonical" href="${escape(url)}" />`,
    )
    .replace('<div id="root"></div>', () => body);
  if (!html.includes(body) || !html.includes('rel="canonical"'))
    throw Error("Unexpected application HTML template");
  return html;
}
