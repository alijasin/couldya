# Build a OnlyFuncs client

The browser SDK runs utilities locally. There is no hosted execution endpoint, account or API key. The public catalog is a static snapshot. Any client can download it or supply its own.

## Discovery for agents

Start at [discovery.json](https://onlyfuncs.com/api/v1/discovery.json) or read the first `link[rel="describedby"][type="application/json"]` in the site or utility HTML. Resolve its `href` against the page URL. Resolve the index's `links` and each tool's `page` and `manifest` against the **index URL**, including on hosts with a project subdirectory.

The v1 index describes shared utilities only. It excludes recipe bodies. The `execution` fields describe running a utility after download. Execution is local to the browser, needs no network and carries no fee. Fetching the static files still requires a connection.

1. Filter `tools` by `input.type`, `output`, `permissions` and task terms in the name and description. Text limits count UTF-16 code units. For images check the file MIME type against `input.mediaTypes` and the desired encoder against `output.formats`. Encoder availability depends on the browser.
2. Follow `links.catalog` for full manifests, `links.schema` for validation, `links.examples` for synthetic inputs and `links.quality` for [build checks](#build-checks). Only load `links.sdk` from a source you trust. Check that the SDK bytes and the selected normalized manifest match `sdkSha256` and `manifestSha256`. These hashes detect mixed builds and cannot authenticate the publisher.
3. Use `catalog.get(entry.id)` with the full catalog, or [download one manifest](#download-one-manifest). Review its permissions and obtain authorization for the task and input before calling `run`.

After building, run `npm run test:e2e -- tests/discovery.spec.ts`. The [fresh-client check](../tests/discovery.spec.ts) starts from inert HTML, matches three fixed queries without tool IDs, checks versioned evidence, then counts words, compares lists and converts a PNG to WebP offline. This measures deterministic integration coverage. Independent agent use and natural-language selection remain untested.

Discovery also links to `links.integrity`, a short JSON guide to the SDK and manifest digests. The standalone manifest files are already normalized. Hashing arbitrary pretty-printed JSON directly can produce a different digest.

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

## Image recipes

Create a portable image package or read the fragment from a link. Both calls are local and return the same shape. Only the explicit call to `run` processes the user-selected File.

```js
import { imageRecipe, parseImageRecipe, run } from "./sdk.js";

const { hash } = imageRecipe("jpeg", 100, {
  resize: { width: 400, height: 500, mode: "pad" },
}); // #/image/v2/jpeg/100/auto/400x500/pad
const link = new URL(hash, siteRoot); // e.g. https://onlyfuncs.com/
const { tool } = parseImageRecipe(link.hash);
const blob = await run(tool, { file });
```

The SDK emits the original v1 link for JPEG or WebP with a file cap and no other options. V2 adds PNG, optional caps, quality and resize options. Build links with the SDK from a clean site root. Both versions reject unrecognized fields. Anyone with the URL can see the settings, including in browser history. Opening a link never executes, saves, lists or submits a package. Only separately reviewed registry entries enter discovery, the catalog and the sitemap.

`imageRecipe(format, limitKB?, { resize?, quality? })` creates a manifest and a canonical fragment. Use `undefined` for no cap. The optional `recipe.resize` object accepts integer width and height from 1 to 16,384 px, with at most 25 million pixels. Omit it to preserve the original dimensions.

| Mode | Output |
| --- | --- |
| `fit` | Fit inside the bounding box without enlarging or cropping. |
| `pad` | Exact size. Center the whole picture with white padding, scaling up if needed. |
| `crop` | Exact size. Supply integer `x` and `y` from 0 to 100 to position the crop along the excess axis. Use 50 for both to center. |

For a live crop, call `const preview = await prepareCropPreview(file, { signal })` once per file in a browser. Use `preview.draw(canvas, resize, format)` on each adjustment with a validated crop and call `preview.close()` when done. Abort pending preparation when replacing a file. The worker applies the same input limits as conversion and returns a thumbnail up to 1,024 pixels per side. Drawing uses the original crop coordinates on that thumbnail and limits the canvas to 512 pixels per side. This shows framing only. Fine detail can differ, especially for narrow crops. Only an explicit `run` encodes a file and checks its byte limit.

The worker resizes before encoding. The optional `recipe.maxOutputKB` is a hard limit of 1–20,000 decimal KB. A miss rejects the run. JPEG and WebP try the requested quality (1–100) first, then search lower settings when capped. Defaults are 100 with a cap and 90 without. PNG always takes one attempt and has no quality option in the link. The worker makes at most nine attempts within its deadline. Encoders vary by browser. CLI and MCP execution support text utilities only.

## Portable functions

A [function package](../registry/examples/label-planner.couldya.json) describes a form and its computation. The manifest uses schema 1 with empty permissions. New functions are unlisted and unreviewed. A [public listing](../CONTRIBUTING.md) requires separate approval. Use it with the v0.9 browser SDK or later.

- `recipe.kind` is `"function"`. Declare 1–12 fields with distinct keys, a label and a type. Keys begin with a lowercase ASCII letter, then use letters, digits or underscores, up to 32 characters. Object prototype names are reserved.
- `text` takes a string, `number` takes a finite number with optional inclusive `min` and `max`, `boolean` takes true or false and `choice` takes one exact string from 2–16 distinct `options`. Supply every key, without extras. String values together can use up to 200,000 UTF-16 code units.
- `source` is a synchronous JavaScript body of at most 12,000 code units. Read `values` and return a string of up to 200,000 code units. The [QuickJS worker limits](../README.md#execution-limits) apply to each call.
- Include 1–5 `examples` with `name`, `values` and an exact `expected` string. The entire package must fit in 16 KiB. Validation checks structure and field values. It cannot establish that the source will run or give the expected answer.

```js
import { createFunction, parseFunction, run, checkFunction } from "./sdk.js";

const { hash } = createFunction({
  schema: 1, id: "packing", name: "Cartons", version: "1.0.0",
  description: "Count whole cartons for a shipment.", permissions: [],
  recipe: {
    kind: "function",
    fields: [
      { key: "items", type: "number", label: "Items", min: 0 },
      { key: "capacity", type: "number", label: "Items per carton", min: 1 }
    ],
    source: "return String(Math.ceil(values.items / values.capacity));",
    examples: [{ name: "Partial box", values: { items: 13, capacity: 6 }, expected: "3" }]
  }
});
const tool = parseFunction(hash);
// After review and explicit authorization, run checks locally.
const author = await checkFunction(tool);
const independent = await checkFunction(tool, [
  { name: "Exact fit", values: { items: 12, capacity: 6 }, expected: "2" }
]);
const answer = await run(tool, { values: { items: 17, capacity: 8 } });
```

`checkFunction(tool, cases?, {signal}?)` snapshots and validates the cases before execution. It reports `scope: "local"`, package or caller origin, manifest SHA-256, runner build and exact matches by name. A mismatch returns false. A worker error or cancellation rejects the call. These results never become shared catalog evidence.

To customize a choice, use `const { tool, hash } = editChoice(original, "layout", "20")` with a function manifest. A fourth argument selects an existing option to replace. This returns a new validated package and link without changing the original, running code or copying form entries. Options are public package data. Replacing an option used by an example fails with the affected example names. Keep the old option or update the examples and expected results together in the package. Test the new option explicitly because existing examples only cover their own inputs.

`createFunction` returns the normalized tool and a `#/function/v1/` fragment containing its UTF-8 JSON encoded as unpadded base64url. Resolve against the application root. The fragment is readable by anyone who receives it and may remain in history. Keep personal information out of package definitions. The generated link excludes runtime inputs and independent checks. Opening a link only renders the package. Review it before running or saving locally.

## Local MCP

Resolve `links.mcp` and `links.skill` against the discovery URL for the [portable server](../README.md#portable-install) and agent guide. The server bundles the current snapshot and exposes five tools over stdio. Its only supported flag is `--config`. No connection, installation or execution follows from reading discovery. Check the URL and obtain user consent before installing software. The checkout instructions below also support opt-in execution.

Follow [setup](../README.md#connect-a-local-agent-with-mcp) to build the catalog and generate the client configuration. The client starts `node /absolute/path/to/apps/mcp/server.mjs` over stdio. The server reads its own checkout's `dist/api/v1/` regardless of the client's working directory. Restart it after rebuilding or updating the checkout.

| Tool | Arguments | Result |
| --- | --- | --- |
| `create_image_link` | `format` (jpeg, webp or png), optional `limitKB`, `quality` and `resize` per [image recipes](#image-recipes) | Settings-only `url`, summary, `listed: false` and `status: "awaiting_user_image"`. No file access or conversion. |
| `add_choice` | Reviewed function `id`, inspected `manifestSha256`, choice field `key` and one new public string `option` | Unlisted `url`, new `manifestSha256`, `parent` with ID, version, digest and credit, and `added`. Returns `status: "unexecuted"` and unknown quality. |
| `create_function` | `package` containing a complete function manifest | Unlisted `url`, `manifestSha256`, `listed: false` and `status: "unexecuted"`. No upload or execution. |
| `search` | Optional `query` of up to 512 characters and `mode` of `literal` (default) or `task` | Text utilities in `tools`, browser forms in `functions`, image tools in `images` and a `runEnabled` flag for text only. Omitting the query lists all. |
| `inspect` | `id` from search | Verified manifest metadata, public `url`, execution conditions, manifest hash, `runEnabled` and `quality`. Images return `linkTool: "create_image_link"` and `runEnabled: false`. Checks apply to the inspected converter. They do not predict whether a specific image fits a cap. Forms add `listing`, a synthetic `example` and always return `runEnabled: false`. Missing or stale checks give `quality.status` of `unknown`. |
| `run` | `id`, reviewed `manifestSha256` and `text` of up to 200,000 UTF-16 code units | Plain text and a structured result with `id`, `manifestSha256` and `text`. Check for protocol errors and `isError` first, then check `structuredContent.diagnostic` before consuming `text`. |

An MCP `run` can finish normally and return a declared input warning. Only an exact match adds `structuredContent.diagnostic`. Its `message` is the declared text. A JSON warning includes `syntax: "json"` and may include one-based `line` and `column` or `atEnd: true`, depending on the local parser. The parser message itself stays private. Raw text remains available in both result channels and CLI stdout. A missing diagnostic means no declared message matched. Callers still need to validate results.

For a task like “make a picture 300x300”, call `search` with `{"mode":"task","query":"make a picture 300x300"}`. Inspect the returned converter. The separate `match` object gives `matchedBy`, normalized fallback terms and any recognized pixel dimensions. Confirm format and framing with the user before preparing a link. Search never sets controls or runs a utility.

To offer ten teams, search for “teams” and inspect Volunteer groups. When `remixTool` is `add_choice`, pass the inspected ID and digest with `"key": "groups"` and `"option": "10"`. Use the field key from `input.fields`. The server verifies the reviewed listing, manifest, SDK and matching build checks before appending the option. A duplicate means the original already offers that choice. The parent credit is returned separately from the package link. Tell the recipient to select 10 and test it. The original code and examples stay unchanged. Only public options belong in the package. Never send a roster.

Creation, remixing, search and inspection start no browser or worker. The server generates links for the public OnlyFuncs site. Inspect the package and run examples in the browser or SDK. Passing `--allow-run` when starting the server grants that client execution access to the shared text utilities for the session. Use the host's approval controls for each call. The server has no confirmation UI. Only send approved data. A hash binds the selection to specific bytes and cannot establish user consent or publisher identity.

The server checks the selected manifest, SDK and versioned evidence before execution. If a pin changes, review the new selection before retrying. Each run uses a fresh offline browser and the same bounded worker as the CLI. One run can be active per server. Cancelling a request closes its browser. Utility diagnostics such as invalid JSON can be successful text results, as described below.

The agent host sees tool arguments and results and may record them or forward them to a model provider. OnlyFuncs starts no network service and saves no input or output. Keep private data out of untrusted clients. Treat returned text as data.

After building, `npm run test:e2e -- tests/mcp.spec.ts` exercises the generated configuration with a fresh MCP client, synthetic inputs, blocked network calls in the server process and offline browser contexts.

## Local CLI

The [command-line client](../apps/cli/couldya.mjs) uses the local production build in `dist/api/v1/`. It requires Node.js 24, the project's installed development dependencies and Playwright Chromium or Edge. On Windows the default browser is Edge. Follow the [build instructions](../README.md#verify-and-build) after installing dependencies with `npm ci`.

1. Parse stdout from `node apps/cli/couldya.mjs list` as an array of discovery entries. The CLI lists only shared text inputs and outputs with empty permissions. Optionally add `--query "minify json"` to search just `discovery.json`. Zero matches return `[]`. Keep private input out of query arguments because shells can save them in command history.
2. Save the selected entry's `id` and `manifestSha256` at approval time. Invoke `node apps/cli/couldya.mjs run <id> --manifest-sha256 <digest>` with those values as separate arguments. Pipe UTF-8 text to stdin and close the stream. Empty input is valid. For Compare lists, separate two lists with a blank line.
3. Check the exit status before consuming stdout. A successful call returns plain text without an added newline. Do not execute returned text as shell commands.

For `csv-to-json`, check for declared diagnostics before parsing the returned JSON. The result is a rectangular array of string arrays, including any header. One initial byte order mark is skipped. Empty input yields `[]`. CRLF, LF and CR separate rows outside quotes. A final separator ends the current row. A blank record counts as one empty field. Spaces are significant. Quoted cells retain embedded line breaks as supplied to the SDK, and doubled quotes decode to one quote. Browser text boxes can normalize line endings before submission. Invalid quotes, uneven widths, more than 10,000 cells or output over 200,000 UTF-16 code units yield a diagnostic without partial rows.

For `compare-lists` v1.0.1 and later, check the two declared diagnostics before consuming a comparison. Supply two nonempty groups separated by one or more blank lines. A missing group or a third group returns a warning as plain text, with structured diagnostic details in MCP. The CLI keeps the same text and exit code zero. Match the entire warning, since the same words can appear as an item in a valid report.

For `duplicate-lines`, successful output is `No duplicate lines.` or one row per repeated item in first-seen order. Each row starts with a JSON string followed by the occurrence count and one-based positions, for example `"A" × 2 · lines 1, 4`. CRLF, CR and LF each count as one line break. Compare the full result with the declared diagnostics before consuming it. More than 5,000 nonblank lines or a report over 200,000 UTF-16 code units returns only a diagnostic.

For `duplicate-json-keys`, supply the original JSON string before parsing or reserializing. Check declared diagnostics for malformed JSON or more than 3,000 keys, counting repeats across all objects. Success returns a JSON array in encounter order, with one `{"first":"1:2","repeat":"1:9"}` record per repeat or `[]` for none. Each pair points to the opening quotes of the first and repeated key in the same object. Positions use one-based line and UTF-16 column numbers. CRLF, LF and CR each advance one line. Comparison is exact after JSON escape decoding, without case folding or Unicode normalization.

For `json-formatter`, check for declared syntax and output-size diagnostics before passing the result to another tool. Successful output uses two-space indentation and LF line breaks with no final newline. Running `json-minifier` on it recovers the original tokens without surrounding whitespace. The formatter preserves repeated keys, escape sequences and number spelling. Check downstream parsers separately if those distinctions matter.

Exit code zero means the utility returned text. For `json-minifier`, compare the exact result against `Invalid JSON. Enter one complete JSON value.` before forwarding it. That diagnostic is never valid JSON. A JSON string containing the same words retains its surrounding quotes. Keep the original result text to preserve duplicate keys and number spelling. Memory and time limits can still fail a run with a nonzero exit status.

The optional pin is 64 lowercase hexadecimal digits. Before reading stdin or launching a browser, a pinned run checks both the discovery digest and the exact generated file bytes, then uses `verifyManifest` from `@couldya/sdk/catalog` to validate the entry in Node. Even reformatting the generated JSON breaks the pin. On mismatch, review the new selection before retrying. Omitting the flag lets `run <id>` use the current build's selection.

A pin covers the manifest only. It cannot authenticate the publisher or freeze the runner. For both commands the CLI checks the SDK digest before importing the SDK in an offline browser. It then requires `verifyManifest` and matching `catalog.quality` evidence before sending text to `run`. Only use artifacts built from a reviewed checkout. A party able to replace the entire build can also replace its hashes. The CLI starts no server and saves no inputs, outputs or browser profile for reuse.

After building, `npm run test:e2e -- tests/cli.spec.ts` exercises the commands with synthetic input and a disposable copy of the build for mismatch tests.

## Try it

Open the [plain HTML client](https://onlyfuncs.com/api/v1/example.html) or read its [source](example.html). The same SDK powers the [React app](../apps/web). To use it on your own origin, copy these public files into a directory and serve it over HTTPS or localhost.

- [sdk.js](https://onlyfuncs.com/api/v1/sdk.js) is a standalone ES module for modern browsers.
- [catalog.json](https://onlyfuncs.com/api/v1/catalog.json) contains the v1 envelope and all shared tool manifests, including script source.
- [package.schema.json](https://onlyfuncs.com/api/v1/package.schema.json) describes the manifest structure for editors and agents.
- [example.html](https://onlyfuncs.com/api/v1/example.html) is an optional text client. It loads the catalog and examples together. If the examples are unavailable, inputs start empty.
- [examples.json](https://onlyfuncs.com/api/v1/examples.json) provides synthetic inputs and expected results by shared utility ID. The [sitemap](https://onlyfuncs.com/sitemap.xml) lists the corresponding public pages at `tools/<id>/`.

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
| `getDiagnosticDetails(tool, result, input)` | Returns the same diagnostic object as MCP or `null`. Also available from `@couldya/sdk/diagnostics` in Node without importing browser workers. |
| `getDiagnostic(tool, result, input)` | For a text result, return the matching declared diagnostic or null. Script manifests can declare exact messages in `recipe.diagnostics` with an optional JSON syntax hint. Browser clients may append parser coordinates without quoting input. |
| `createCatalog({version: 1, tools}, options?)` | Validate all manifests and reject duplicate shared IDs. Read-only unless given a storage provider. |
| `catalog.list()`, `catalog.get(id)`, `catalog.isShared(id)` | Discover utilities, retrieve a manifest or check its origin. Unknown lookups throw. |
| `catalog.search({query, input})` | Return matching manifests in catalog order. Both fields are optional. Use `"text"` for text and script recipes, `"image"` for images or `"form"` for functions. |
| `qualityForBuild(tool, evidence, build)` | For a verified manifest, match evidence against the expected `runnerBuild` and `sdkSha256` from a trusted discovery index. Returns a promise for the checks or `null`. Browser catalogs use their embedded runner fingerprint. |
| `catalog.searchTasks({query, input})` | Filter by input and conversion direction before trying literal search. Returns `{matches, matchedBy, terms, dimensions?}`. |
| `searchTasks(entries, query, listings?)` | Same search on discovery entries. Use `index.tools` and `index.listings`. Results keep the original entries intact for verification. |
| `searchMetadata(entries, query, listings?)` | Filter discovery entries or manifests in order using the same term matching. Returns a new array of original entries. Verify the selected manifest separately before running it. |
| `sampleImage()` | Create the example PNG locally. Returns a promise for a transparent 240 × 160 File with an orange circle. |
| `run(tool, input, {signal}?)` | Return a promise for a string or Blob. Reject on invalid input, execution error, cancellation or timeout. Each call creates and terminates its own worker. |

Use `{text: "…"}` for text and script recipes. For functions pass `{values}` with the exact fields. For images pass `{file, format, quality}` with a browser File. Omitted format and quality default to the first declared format and package quality. See [limits and script behavior](../README.md#execution-limits).

In v0.9.1 the catalog and discovery documents include a separate `listings` array with credit, ID, manifest SHA-256, optional keywords and optional `remixOf` parent ID and SHA-256. Match ID and digest before displaying credit. These editorial claims are separate from manifest verification. Form examples in `examples.json` contain `name`, `values` and `expected`.

The web catalog uses task search. For tools named in the form `A to B` or `A into B` with single-word endpoints, task search excludes reversed requests such as “convert my B to A” before matching. This is a naming convention. It does not infer a converter's capabilities from its code. Keyword-only queries such as “JSON CSV” can match either direction. A remaining literal hit suppresses fallback suggestions. Otherwise the fallback recognizes a small English vocabulary, common connecting words and one valid pixel pair such as `317 × 192`. For a complete request such as “pretty-print JSON”, “beautify JSON” or “make JSON readable”, the fallback looks for the words `format` and `json`. “Compact JSON” maps to `minify` and `json`. The returned `terms` explain those matches. Extra constraints like “with comments” prevent these rewrites. It checks every remaining word against whole metadata words. It gives up on unsupported numbers and unknown terms. Treat results as candidates, then inspect capabilities. `matchedBy` is `literal`, `task` or `none`.

Literal search runs locally. Each whitespace-separated term must appear as a case-insensitive substring in the name, ID, description or reviewed keywords. Pass `index.listings` as the third argument to search discovery with the same keywords as the catalog. Terms may match different fields. Empty queries match all utilities of the requested input type. Search ignores recipe source and leaves `list()` and `get(id)` unchanged.

To reproduce a public example, use `{text: example.text}` for a text input or `{file: await sampleImage(), format: example.format}` for an image. Import `sampleImage` from the same SDK. The `expected` field contains the exact text result or a description of the image result. Loading a sample never runs a package.

Local publishing is optional. Pass `{storage: () => localStorage}` as the second argument to `createCatalog`. Use `listLocal()`, `publishLocal(tool)`, `publishLocal(replacement, previous)` or `removeLocal(previous)` on the returned catalog. A local manifest cannot replace a shared ID. Storage belongs to the calling browser origin. A fork on another origin can import an exported package.

## Build checks

[quality.json](https://onlyfuncs.com/api/v1/quality.json) reports specific examples tested by the OnlyFuncs build. Fetch it alongside the catalog, or bundle the generated snapshot via `@couldya/registry/quality` for offline use.

```js
const checksResponse = await fetch("./quality.json");
const evidence = checksResponse.ok ? await checksResponse.json() : null;
const result = await catalog.quality(catalog.get("word-counter"), evidence);
console.log(result?.checks ?? "No matching evidence");
```

Use the manifest from the catalog. The SDK and MCP `inspect` label matching results with `scope: "build"`. They keep the ordered `checks` array and add `groups`, each with an `origin` and a list of case `names`. For reviewed functions, `author` identifies examples packaged with the function and `review` identifies separate inputs supplied by a maintainer. The v1 report stays unchanged. The SDK splits only a complete sequence of labeled checks whose author names match the manifest in order. Other reports use a single `build` group.

A local example run does not update a published report. An unlisted link can pass all its author's examples without having a published report. Compare the manifest and runner before comparing results.

A match includes the browser version, named checks, tool ID, version and three SHA-256 digests.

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
| [local](../apps/local) | Shared local artifact checks and offline browser execution for the [CLI](../apps/cli) and [MCP server](../apps/mcp) |

Run `npm run build:api` from the root to regenerate `registry/generated/api/v1/` without building the React app. Restart `npm run dev` after registry changes. Workspace packages are local source packages. Use the full build for CLI and MCP execution.

## Reviewed task pages

Follow `links.tasks` relative to the discovery URL to get a JSON array. Resolve each `path` against the site root (including the project subpath). MCP `inspect` returns absolute links in `taskPages`. Select by title and constraints and check the underlying `toolId` against discovery. Visiting a specific path reveals the task to the host. Ordinary in-app navigation works offline after the initial load.

`prepareTaskPage(proposal, tools)` accepts a slug, toolId, title, summary and two to five steps. Use a validated catalog or a candidate tool array. Only the image converter can include an optional canonical `recipeHash` from `imageRecipe`. The SDK derives the relative page path and local route. This is a local preview. It neither runs the tool nor publishes anything. Published converter evidence does not certify individual presets. A task page may document a form but cannot set its inputs.
