# Build a Couldya client

The browser SDK runs utilities locally. There is no hosted execution endpoint, account or API key. The public catalog is a static snapshot. Any client can download it or supply its own.

## Try it

Open the [plain HTML client](https://alijasin.github.io/couldya/api/v1/example.html) or read its [source](example.html). The same SDK powers the [React app](../apps/web). To use it on your own origin, copy these public files into a directory and serve it over HTTPS or localhost.

- [sdk.js](https://alijasin.github.io/couldya/api/v1/sdk.js) is a standalone ES module for modern browsers.
- [catalog.json](https://alijasin.github.io/couldya/api/v1/catalog.json) contains the v1 envelope and all shared tool manifests, including script source.
- [package.schema.json](https://alijasin.github.io/couldya/api/v1/package.schema.json) describes the manifest structure for editors and agents.
- [example.html](https://alijasin.github.io/couldya/api/v1/example.html) is optional.

For reproducible execution, keep a reviewed copy of the SDK and catalog together. The public v1 URLs track the current release. Treat an SDK as trusted application code and utility packages as untrusted input.

```js
import { createCatalog, run } from "./sdk.js";

const response = await fetch("./catalog.json");
if (!response.ok) throw Error("Catalog unavailable");
const catalog = createCatalog(await response.json());
console.log(catalog.list().map(tool => tool.id));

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
| `packageSchema()` | Produce the structural JSON Schema. Use the parser for the final byte limit, normalization and semantic checks. |
| `createCatalog({version: 1, tools}, options?)` | Validate all manifests and reject duplicate shared IDs. Read-only unless given a storage provider. |
| `catalog.list()`, `catalog.get(id)`, `catalog.isShared(id)` | Discover utilities, retrieve a manifest or check its origin. Unknown lookups throw. |
| `run(tool, input, {signal}?)` | Return a promise for a string or Blob. Reject on invalid input, execution error, cancellation or timeout. Each call creates and terminates its own worker. |

Use `{text: "…"}` for text and script recipes. For images pass `{file, format, quality}` with a browser File. Omitted format and quality default to the first declared format and package quality. See [limits and script behavior](../README.md#execution-limits).

Local publishing is optional. Pass `{storage: () => localStorage}` as the second argument to `createCatalog`. Use `listLocal()`, `publishLocal(tool)`, `publishLocal(replacement, previous)` or `removeLocal(previous)` on the returned catalog. A local manifest cannot replace a shared ID. Storage belongs to the calling browser origin. A fork on another origin can import an exported package.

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
