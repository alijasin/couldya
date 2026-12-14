function escape(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Keep Vite's exact asset names and production CSP, including on project subpaths.
export function renderPage(shell, tool, example, url) {
  const name = escape(tool.name);
  const description = escape(tool.description);
  const input = escape(example.text ?? example.input);
  const expected = escape(example.expected);
  const body = `<div id="root" data-shared-id="${escape(tool.id)}">
      <header><div class="wrap"><a class="brand" href="../../">Couldya</a>
        <a href="../../#/catalog">Catalog</a></div></header>
      <main class="wrap">
        <div class="head"><div><h1>${name}</h1>
          <p>${description}</p><small>Version ${escape(tool.version)} · Runs locally in your browser</small>
        </div></div>
        <section class="panel">
          <h2>Example</h2>
          <p>Input</p><pre>${input}</pre>
          <p>Expected output</p><pre>${expected}</pre>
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
      "<title>Couldya</title>",
      () =>
        `<title>${name} · Couldya</title>\n    <link rel="canonical" href="${escape(url)}" />`,
    )
    .replace('<div id="root"></div>', () => body);
  if (!html.includes(body) || !html.includes('rel="canonical"'))
    throw Error("Unexpected application HTML template");
  return html;
}
