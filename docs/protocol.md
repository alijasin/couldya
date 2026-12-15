# Build a Couldya client

The browser SDK runs utilities locally. There is no hosted execution endpoint, account or API key. The public catalog is a static snapshot. Any client can download it or supply its own.

## Discovery for agents

Start at [discovery.json](https://alijasin.github.io/couldya/api/v1/discovery.json) or read the first `link[rel="describedby"][type="application/json"]` in the site or utility HTML. Resolve its `href` against the page URL. Resolve the index's `links` and each tool's `page` and `manifest` against the **index URL**, including on hosts with a project subdirectory.

The v1 index describes shared utilities only. It excludes recipe bodies. The `execution` fields describe running a utility after download. Execution is local to the browser, needs no network and carries no fee. Fetching the static files still requires a connection.

1. Filter `tools` by `input.type`, `output`, `permissions` and task terms in the name and description. Text limits count UTF-16 code units. For images check the file MIME type against `input.mediaTypes` and the desired encoder against `output.formats`. Encoder availability depends on the browser.
2. Follow `links.catalog` for full manifests, `links.schema` for validation, `links.examples` for synthetic inputs and `links.quality` for [build checks](#build-checks). Only load `links.sdk` from a source you trust. Check that the SDK bytes and the selected normalized manifest match `sdkSha256` and `manifestSha256`. These hashes detect mixed builds and cannot authenticate the publisher.
3. Use `catalog.get(entry.id)` with the full catalog, or [download one manifest](#download-one-manifest). Review its permissions and obtain authorization for the task and input before calling `run`.

After building, run `npm run test:e2e -- tests/discovery.spec.ts`. The [fresh-client check](../tests/discovery.spec.ts) starts from inert HTML, matches three fixed queries without tool IDs, checks versioned evidence, then counts words, compares lists and converts a PNG to WebP offline. This measures deterministic integration coverage. Independent agent use and natural-language selection remain untested.

### Download one manifest

Requesting a specific manifest or public page can reveal your tool choice to the host. The default web app bundles all shared tools and uses local navigation. To avoid a tool-specific request in another client, use `links.catalog` and select locally.

This example assumes a reviewed SDK and a trusted v1 index. The client controls network access. The SDK helper only checks the supplied JSON text.

```js
import { createCatalog, verifyManifest } from "./sdk.js";

async function loadSelected(indexURL, index, entry) {
  const url = new URL(entry.manifest, indexURL);
  if (url.origin !== new URL(indexURL).origin) throw Error("Unexpected origin");
  const response = await fetch(url, { credentials: "omit", redirect: "error" });
  if (!response.ok) throw Error("Manifest unavailable");
  const tool = await verifyManifest(entry, await response.text());
  const catalog = createCatalog({
    version: 1, sdkSha256: index.sdkSha256, tools: [tool],
  });
  return { tool, catalog }; // Use catalog.quality(tool, evidence) as usual.
}
```

The helper checks the normalized SHA-256 digest and the complete v1 entry, including ID, version, permissions, ordered formats, limits and relative paths. Reordered JSON object keys and formatting whitespace are accepted. A mismatch rejects the promise. Refresh the index and review the new selection before retrying. Verification requires Web Crypto and does not authenticate the publisher or run the package.

## Local CLI

The [command-line client](../apps/cli/couldya.mjs) uses the local production build in `dist/api/v1/`. It requires Node.js 24, the project's installed development dependencies and Playwright Chromium or Edge. On Windows the default browser is Edge. Follow the [build instructions](../README.md#verify-and-build) after installing dependencies with `npm ci`.

1. Parse stdout from `node apps/cli/couldya.mjs list` as an array of discovery entries. The CLI lists only shared text inputs and outputs with empty permissions. Optionally add `--query "minify json"` to search just `discovery.json`. Zero matches return `[]`. Keep private input out of query arguments because shells can save them in command history.
2. Save the selected entry's `id` and `manifestSha256` at approval time. Invoke `node apps/cli/couldya.mjs run <id> --manifest-sha256 <digest>` with those values as separate arguments. Pipe UTF-8 text to stdin and close the stream. Empty input is valid. For Compare lists, separate two lists with a blank line.
3. Check the exit status before consuming stdout. A successful call returns plain text without an added newline. Do not execute returned text as shell commands.

Exit code zero means the utility returned text. For `json-minifier`, compare the exact result against `Invalid JSON. Enter one complete JSON value.` before forwarding it. That diagnostic is never valid JSON. A JSON string containing the same words retains its surrounding quotes. Keep the original result text to preserve duplicate keys and number spelling. Memory and time limits can still fail a run with a nonzero exit status.

The optional pin is 64 lowercase hexadecimal digits. Before reading stdin or launching a browser, a pinned run checks both the discovery digest and the exact generated file bytes, then uses `verifyManifest` from `@couldya/sdk/catalog` to validate the entry in Node. Even reformatting the generated JSON breaks the pin. On mismatch, review the new selection before retrying. Omitting the flag lets `run <id>` use the current build's selection.

A pin covers the manifest only. It cannot authenticate the publisher or freeze the runner. For both commands the CLI checks the SDK digest before importing the SDK in an offline browser. It then requires `verifyManifest` and matching `catalog.quality` evidence before sending text to `run`. Only use artifacts built from a reviewed checkout. A party able to replace the entire build can also replace its hashes. The CLI starts no server and saves no inputs, outputs or browser profile for reuse.

After building, `npm run test:e2e -- tests/cli.spec.ts` exercises the commands with synthetic input and a disposable copy of the build for mismatch tests.

## Try it

Open the [plain HTML client](https://alijasin.github.io/couldya/api/v1/example.html) or read its [source](example.html). The same SDK powers the [React app](../apps/web). To use it on your own origin, copy these public files into a directory and serve it over HTTPS or localhost.

- [sdk.js](https://alijasin.github.io/couldya/api/v1/sdk.js) is a standalone ES module for modern browsers.
- [catalog.json](https://alijasin.github.io/couldya/api/v1/catalog.json) contains the v1 envelope and all shared tool manifests, including script source.
- [package.schema.json](https://alijasin.github.io/couldya/api/v1/package.schema.json) describes the manifest structure for editors and agents.
- [example.html](https://alijasin.github.io/couldya/api/v1/example.html) is an optional text client. It loads the catalog and examples together. If the examples are unavailable, inputs start empty.
- [examples.json](https://alijasin.github.io/couldya/api/v1/examples.json) provides synthetic inputs and expected results by shared utility ID. The [sitemap](https://alijasin.github.io/couldya/sitemap.xml) lists the corresponding public pages at `tools/<id>/`.

Choose a text utility and press **Run locally**. Switching utilities keeps separate drafts in page memory. Editing or switching cancels the current run and clears its output. The client makes no per-utility requests.

For reproducible execution, keep a reviewed copy of the SDK and catalog together. The public v1 URLs track the current release. Treat an SDK as trusted application code and utility packages as untrusted input.

```js
import { createCatalog, run } from "./sdk.js";

const response = await fetch("./catalog.json");
if (!response.ok) throw Error("Catalog unavailable");
const catalog = createCatalog(await response.json());
console.log(catalog.list().map(tool => tool.id));
const matches = catalog.search({ query: "reading time", input: "text" });
console.log(matches.map(tool => tool.id)); // Includes "word-counter"

// Invoke only after the user or agent has authorized this tool and input.
const tool = catalog.get("word-counter");
console.log(await run(tool, { text: "Ready for takeoff" }));
```

Once the module and catalog are loaded, execution works offline. A client fetching a catalog needs permission to connect to that source. The React app bundles the same generated JSON so it can disable connections. Browser policy must permit blob workers and WebAssembly compilation for the script runner. Never grant a downloaded utility access to page JavaScript.

## Interface

| API | Contract |
| --- | --- |
| `parsePackage(json)` | Validate a UTF-8 manifest string up to 16 KiB. Throws on unknown fields, unsupported versions or extra permissions. |
| `validateTool(value)` | Validate a parsed JSON object and return a normalized copy. |
| `describeTool(tool)` | Validate a manifest and return the metadata used in discovery. The registry adds page and manifest URLs and the manifest hash. |
| `verifyManifest(entry, json)` | Return a promise for the validated tool matching a discovery entry. Performs no network or storage operations. |
| `packageSchema()` | Produce the structural JSON Schema. Use the parser for the final byte limit, normalization and semantic checks. |
| `createCatalog({version: 1, tools}, options?)` | Validate all manifests and reject duplicate shared IDs. Read-only unless given a storage provider. |
| `catalog.list()`, `catalog.get(id)`, `catalog.isShared(id)` | Discover utilities, retrieve a manifest or check its origin. Unknown lookups throw. |
| `catalog.search({query, input})` | Return matching manifests in catalog order. Both fields are optional. Use `"text"` for text and script recipes or `"image"` for image recipes. |
| `searchMetadata(entries, query)` | Filter discovery entries or manifests in order using the same term matching. Returns a new array of original entries. Verify the selected manifest separately before running it. |
| `sampleImage()` | Create the example PNG locally. Returns a promise for a transparent 240 × 160 File with an orange circle. |
| `run(tool, input, {signal}?)` | Return a promise for a string or Blob. Reject on invalid input, execution error, cancellation or timeout. Each call creates and terminates its own worker. |

Use `{text: "…"}` for text and script recipes. For images pass `{file, format, quality}` with a browser File. Omitted format and quality default to the first declared format and package quality. See [limits and script behavior](../README.md#execution-limits).

Search runs locally. Each whitespace-separated term must appear as a case-insensitive substring in the name, ID or description. Terms may match different fields. Empty queries match all utilities of the requested input type. Search ignores recipe source and leaves `list()` and `get(id)` unchanged.

To reproduce a public example, use `{text: example.text}` for a text input or `{file: await sampleImage(), format: example.format}` for an image. Import `sampleImage` from the same SDK. The `expected` field contains the exact text result or a description of the image result. Loading a sample never runs a package.

Local publishing is optional. Pass `{storage: () => localStorage}` as the second argument to `createCatalog`. Use `listLocal()`, `publishLocal(tool)`, `publishLocal(replacement, previous)` or `removeLocal(previous)` on the returned catalog. A local manifest cannot replace a shared ID. Storage belongs to the calling browser origin. A fork on another origin can import an exported package.

## Build checks

[quality.json](https://alijasin.github.io/couldya/api/v1/quality.json) reports specific examples tested by the Couldya build. Fetch it alongside the catalog, or bundle the generated snapshot via `@couldya/registry/quality` for offline use.

```js
const checksResponse = await fetch("./quality.json");
const evidence = checksResponse.ok ? await checksResponse.json() : null;
const result = await catalog.quality(catalog.get("word-counter"), evidence);
console.log(result?.checks ?? "No matching evidence");
```

Use the manifest from the catalog. A match includes the browser version, named checks, tool ID, version and three SHA-256 digests.

- `manifestSha256` hashes UTF-8 bytes of `JSON.stringify(validateTool(tool))`, including the normalized script source and metadata. The SDK exports `manifestSha256(tool)` for inspection.
- `runnerBuild` identifies the engine, protocol and SDK sources, lockfile and Vite configs in both builds.
- `sdkSha256` identifies the exact SDK file used in the test. The lookup compares it to the catalog value. Clients independently verifying downloads can hash the uncompressed SDK file themselves.

The method returns `null` for local-only tools, mismatched versions or hashes, missing or malformed evidence, duplicate result entries and unavailable Web Crypto. Keep this state distinct from a failed check. The hashes bind results to a build but do not authenticate the publisher. A passing example makes no claim about security, overall correctness, performance or results on other devices.

`npm run build:api` resets the evidence file to `null`. The full build runs [maintainer fixtures](../registry/fixtures.mjs) through [the real SDK and its workers](../registry/quality.test.mjs). A failed assertion stops release. Only checked shared tools receive entries. No user files or execution histories are collected.

## Make a tool

Save this as `line-sorter.couldya.json`, open Publisher, select the file and preview it. No build is required to try it locally.

```json
{
  "schema": 1,
  "id": "line-sorter",
  "name": "Line sorter",
  "version": "1.0.0",
  "description": "Trim and sort lines.",
  "permissions": [],
  "recipe": { "kind": "text", "steps": ["trim", "sort"] }
}
```

## Repository boundaries

| Workspace | Responsibility |
| --- | --- |
| [protocol](../packages/protocol) | Versioned manifest, limits and input types |
| [engine](../packages/engine) | Execution, input validation, deadlines, cancellation and worker isolation |
| [sdk](../packages/sdk) | Public API, discovery and optional browser storage |
| [registry](../registry) | Reviewed packages, catalog and schema generation |
| [web](../apps/web) | Reference UI using the SDK |

Run `npm run build:api` from the root to regenerate `registry/generated/api/v1/` without building the React app. Restart `npm run dev` after registry changes. Workspace packages are local source packages. No npm publication or MCP server is required. Future MCP and CLI clients should adapt the protocol to their environments without introducing different permissions.
