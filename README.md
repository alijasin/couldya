<img src="apps/web/assets/icon.svg" width="64" height="64" alt="">

# OnlyFuncs

[Open OnlyFuncs](https://onlyfuncs.com/) · [To-do list](TODO.md) · [Roadmap](ROADMAP.md) · [Founding principles](PHILOSOPHY.md)

OnlyFuncs runs small utilities in your browser. Type a task like “split into teams” on the homepage. Press Enter to open a single match or choose a result. Searches stay in the current tab. Open **Catalog → Image converter** to convert a photo, or try **Publisher → Text cleaner → Publish locally** to add your first utility.

Try [Compare lists](https://onlyfuncs.com/tools/compare-lists/), [Word counter](https://onlyfuncs.com/tools/word-counter/) or [Image converter](https://onlyfuncs.com/tools/image-converter/) without using personal data. Choose **Try an example → Load example**, then run it. Each shared utility has a permanent page with sample input and expected output. You can read the example without JavaScript.

## Build a function

Open [OnlyFuncs](https://onlyfuncs.com/) and choose **Build a function**. Start with the [label sheet planner](registry/examples/label-planner.couldya.json). Review the code, choose **Check examples**, then try a different print run. To test a result yourself, select **Compare with my expected output**. The function never sees your expected answer.

Choose **Edit package** to change the JSON or paste a new function. **Preview changes** builds its form without executing code. For drafts, **Share → Copy function link** includes the entire package, including source and author examples. Use synthetic examples only. Anyone with the link can read it. Form entries, personal checks and results stay out of the link. If a chat app truncates a long link, send the downloaded package instead. Opening it does not run code or save a catalog entry.

Try [Volunteer groups](https://onlyfuncs.com/tools/volunteer-groups/) or the [Floor tile box calculator](https://onlyfuncs.com/tools/floor-tile-boxes/). Both came from [agent trials](evals/README.md#function-creation-trials). Copying a reviewed function link shares its short public page. Your settings stay on your device.

To contribute one, choose **Request a public listing** on a draft. Follow the [GitHub review steps](CONTRIBUTING.md) or read the [SDK guide](docs/protocol.md#portable-functions).

## Share an image recipe

Open the [image converter](https://onlyfuncs.com/tools/image-converter/) or choose **Resize or compress a photo** on the homepage. The converter starts with WebP and no file limit. The homepage shortcut starts with JPEG and a 200 KB limit. Both open the same editor.

Enter **Width (px)** and **Height (px)** for an exact size. White padding keeps the whole picture visible. Choose **Exact size · Crop** to fill the frame or **Fit inside a box** to set upper bounds. Leave both fields blank for the original dimensions. Enter **Max size (KB)** to cap the file size or leave it empty for no limit (1 KB = 1,000 bytes).

For a CV photo, choose **JPEG → Exact size · White padding**, enter **400 × 500** and set the limit to **100 KB**. Choose **Copy recipe link**. You can do this without selecting a photo. Send the link to someone who can reach the same site. A localhost link only works on a machine serving the app at that address.

The recipient chooses their own image and runs the recipe. Check the preview, output dimensions and byte count before downloading. Padding fills the empty edges and transparent areas. It cannot replace a photographed background. PNG is lossless, so a small file limit may require smaller dimensions or a different format.

Shared links open with editable settings. Changes update the address bar and share link. Back returns to the original. **Download package** saves a portable copy for the local publisher. The link contains settings only. Anyone with it can reuse them. Sharing doesn’t put a recipe in the public catalog, search or sitemap. See the [SDK example](docs/protocol.md#image-recipes).

For exploratory testing, use the [manual agent trials](evals/README.md). Printing a brief launches no agents. GitHub Actions runs the deterministic checks on its own.

## Try it on your phone

1. Open the [image converter](https://onlyfuncs.com/tools/image-converter/) in your browser.
2. Tap **Choose image** for an existing JPEG, PNG or WebP under 20 MB and 25 megapixels. On touch devices **Take photo** requests camera capture. Your browser may still show a picker. Your camera and phone backups can save their own copies.
3. Pick a format and adjust the dimensions if needed. Tap **Convert image** or **Compress image**, then download the result. Your original stays unchanged.

Once the page loads you can try this in airplane mode. Stay on the page until you're done. Reloading requires a connection. Local packages stay in the browser where you added them.

Tap the test count on a utility to see the examples OnlyFuncs checked, the browser used and the build fingerprints. **Test results unknown** means there is no matching evidence for that package and runner. The checks cover specific behaviors and do not certify safety.

Found a problem? [Report it](https://github.com/alijasin/couldya/issues) with your device, browser and steps to reproduce. Leave private files out of public issues.

## Compare two lists

Open [Compare lists](https://onlyfuncs.com/tools/compare-lists/), paste the following example and select **Run utility**.

```text
pear
apple

apple
plum
```

Only the first list contains `pear`, only the second contains `plum`, and both contain `apple`. The [package](registry/compare-lists.couldya.json) trims each line and matches the remaining text exactly, including case and internal spaces. Repeated items appear once, in first-seen order. Shared items follow the first list's order. One or more blank lines separate the lists.

## Moving from the previous site

OnlyFuncs runs at [onlyfuncs.com](https://onlyfuncs.com/). The repository, `@couldya` imports, MCP configuration key and `.couldya.json` package format retain their existing names for compatibility. Browser storage belongs to the origin that saved it. Local packages from the previous site do not automatically appear on the new domain. Import a downloaded package or reopen a saved function link. Existing links can also be updated by replacing the old project URL with the new site root and keeping the fragment intact.

## Share a task

Choose **Ready to share** on the homepage. Try a [175 KB photo submission](https://onlyfuncs.com/tasks/compress-jpeg-to-175kb/), a [300 × 300 profile photo](https://onlyfuncs.com/tasks/resize-photo-to-300x300/) or [volunteer teams](https://onlyfuncs.com/tasks/split-volunteers-into-teams/). Copy instructions to send the same public requirements to several people. Each person supplies their own data locally. Editing image settings creates an unlisted recipe link.

Agents can discover [reviewed tasks](https://onlyfuncs.com/api/v1/tasks.json) or use MCP inspection. Creators can [draft a task page](CONTRIBUTING.md#propose-a-task-page) before requesting review.

## Review duplicate lines

Open [Find duplicate lines](https://onlyfuncs.com/tools/duplicate-lines/) and paste up to 5,000 nonblank entries, one per line. The report keeps the original positions visible without sorting or changing your list. For example, `"Mina" × 3 · lines 1, 5, 6` means you can check all three entries before deciding what to remove.

The [package](registry/duplicate-lines.couldya.json) skips blank lines but counts their positions. It ignores surrounding whitespace and preserves case, internal spacing and Unicode spelling. Repeated entries appear in first-seen order with JSON quoting. Oversized reports return a diagnostic instead of partial results.

## Convert CSV to JSON

Paste comma-separated text into [CSV to JSON](https://onlyfuncs.com/tools/csv-to-json/). Each row becomes an array of strings, including the first row. That keeps repeated headers in their original positions and preserves IDs such as `0012` and `9007199254740993` exactly.

The [converter](registry/csv-to-json.couldya.json) accepts quoted commas, multiline cells and doubled quotes. Each row needs the same number of cells. Include the final comma if the last cell is empty. The limit is 10,000 cells, including headers.

## Find duplicate JSON keys

Paste the original text into [Find duplicate JSON keys](https://onlyfuncs.com/tools/duplicate-json-keys/) before importing it. Many parsers keep only the last value for a name. For `{"id":1,"id":2}`, the report is `[{"first":"1:2","repeat":"1:9"}]`. Read each position as line and column, starting at one on the opening quote. The report omits names and values.

The tool compares decoded keys inside each object, so `"a"` and `"\u0061"` match. Separate objects can reuse names. An empty array means no duplicates. The limit is 3,000 keys across the document.

## Format JSON for review

Paste one JSON value into [JSON formatter](https://onlyfuncs.com/tools/json-formatter/). It uses two spaces per level and keeps empty arrays and objects compact. Repeated keys remain visible, and numbers such as `1.20e+03` and `9007199254740993` keep their original spelling. Formatting changes only whitespace outside strings. If indentation would push the result above 200,000 UTF-16 code units, the tool reports the limit and returns no partial output.

## Minify JSON

Open [JSON minifier](https://onlyfuncs.com/tools/json-minifier/) and paste one JSON value. The [package](registry/json-minifier.couldya.json) checks syntax, then removes only spaces, tabs and line breaks outside strings. It keeps duplicate keys in order, preserves escapes and leaves numbers such as `9007199254740993` and `12.50` exactly as written.

The web app shows malformed JSON as an error with a location when available. Starting with JSON minifier 1.0.1, clients can detect this diagnostic from the manifest. Refresh a saved manifest pin after reviewing the update. The CLI still returns the plain text `Invalid JSON. Enter one complete JSON value.` without quoting your input. See [CLI checks](docs/protocol.md#local-cli) for handling it in a pipeline.

## Connect a local agent with MCP

The [local MCP server](apps/mcp/server.mjs) searches and inspects the shared catalog over standard input and output. It can prepare photo links, create unlisted functions and optionally run reviewed text tools. It runs on the machine that starts it, with no listening port or hosted execution service.

### Portable install

With Node.js 24 and npm, install the read-only server from OnlyFuncs. The archive includes dependencies, the reviewed catalog and the [agent guide](skills/onlyfuncs/SKILL.md). No checkout, browser or account is required. Use HTTPS and stop if certificate validation fails.

```sh
npm install --global --ignore-scripts https://onlyfuncs.com/api/v1/onlyfuncs-mcp.tgz
```

Connect your MCP client to the command `onlyfuncs-mcp` with no arguments, or run `onlyfuncs-mcp --config` to print the exact Node path and arguments for your client. On Windows PowerShell, use `npm.cmd` and `onlyfuncs-mcp.cmd` if script execution is restricted. Add the printed entry to your client and reconnect. This never edits your client configuration.

Try “Prepare a JPEG link with a 175 KB limit and keep the original dimensions.” The portable server can search, inspect, prepare links and remix functions offline. It cannot run them. The connected host can see your messages. Keep private data in the browser.

Reinstall and restart to refresh the snapshot. Remove the client entry and run `npm uninstall --global onlyfuncs-mcp` to uninstall. The [archive checksum](https://onlyfuncs.com/api/v1/onlyfuncs-mcp.tgz.sha256) checks download consistency. It cannot establish publisher identity. For a local build, replace the URL with `./dist/api/v1/onlyfuncs-mcp.tgz`.

### Checkout and optional execution

Use a reviewed checkout, Node.js 24 and `npm ci`. On Windows the runner uses Edge by default. Elsewhere install Chromium with `npx playwright install chromium`. From the project root, choose one setup command.

```sh
# Search, inspect and generate unlisted function links without execution
npm run setup:mcp

# Also let the connected client run reviewed text utilities
npm run setup:mcp -- --allow-run
```

Setup builds and checks the local artifacts, then prints a configuration with absolute paths. Add the printed `couldya` entry to your client's MCP servers and reconnect. Setup leaves client settings unchanged. For clients with separate fields, use the printed command and argument list. After building, `node apps/mcp/config.mjs` prints the configuration again, with the same optional flag.

Try “Give me a link for a 300 × 300 JPEG up to 100 KB with white padding.” The agent can call `create_image_link` and return [this preset](https://onlyfuncs.com/#/image/v2/jpeg/100/auto/300x300/pad). You choose the photo in your browser. The agent needs only the settings.

Try “Give me a link to split volunteers into ten groups. I’ll enter the names myself.” An agent can search for teams, inspect Volunteer groups and call `add_choice` to extend its menu. Open the unlisted link, select 10 and try a made-up roster first. The original code stays unchanged, so a new option needs its own check. The host sees the public option and the package in the returned link. Keep names in the browser.

For a new function, `create_function` validates a package with synthetic examples and returns an unlisted link. Review and test it in the browser.

Try asking the connected agent to “Find a utility to minify JSON, inspect its checks, then run it on `[ 9007199254740993, 12.50 ]`.” Expect `[9007199254740993,12.50]`. The agent host can see the input and result. Use synthetic data when testing. See [MCP access and privacy](docs/protocol.md#local-mcp) for the approval model.

## Run from the command line

The [local CLI](apps/cli/couldya.mjs) lets an agent list and run shared text utilities from a trusted checkout. Follow [Verify and build](#verify-and-build) once with Node.js 24 and `npm ci`. After the build you can disconnect. No preview server is needed.

```sh
node apps/cli/couldya.mjs list
node apps/cli/couldya.mjs list --query "minify json"
echo "The last train leaves at midnight." | node apps/cli/couldya.mjs run word-counter
```

`list` returns JSON metadata without launching a browser. `run` accepts a listed ID and reads UTF-8 from stdin until EOF, up to 200,000 UTF-16 code units. It writes the exact result to stdout. Failures produce a nonzero exit code and a diagnostic on stderr. Pass private text through a pipe from your application to keep it out of command history. Treat output as untrusted text.

Use `--query` for task keywords only. The CLI searches local metadata and returns `[]` when nothing matches. Command arguments may appear in shell history and process listings.

To run exactly the manifest you reviewed, save its `id` and `manifestSha256` from `list`. Use `run <id> --manifest-sha256 <digest>` with those saved values. A changed manifest stops the command before it reads stdin. Review the change before accepting a new digest. A pin cannot authenticate a publisher.

Each run starts a fresh headless browser, verifies the local SDK bytes, manifest and matching build checks, then calls the same offline worker as the web app. Browser startup adds overhead. The CLI accepts no paths, URLs, image inputs or custom packages. See [CLI checks](docs/protocol.md#local-cli) for details.

## Build your own client

Start with the [discovery index](https://onlyfuncs.com/api/v1/discovery.json) to select a shared utility by input, output and permissions before downloading code. See [discovery for agents](docs/protocol.md#discovery-for-agents) for a reproducible three-task check.

Clients can [download and verify one manifest](docs/protocol.md#download-one-manifest). A tool-specific URL can reveal the choice to the host. The web catalog keeps selection local by bundling every shared utility.

Use the [public browser SDK](docs/protocol.md), [JSON catalog](https://onlyfuncs.com/api/v1/catalog.json) and [package schema](https://onlyfuncs.com/api/v1/package.schema.json). Inspect [build checks](docs/protocol.md#build-checks) or try the [plain HTML example](https://onlyfuncs.com/api/v1/example.html). No server processes utility inputs.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

## Publish a recipe

1. Download a starter in Publisher. Edit the JSON to give it a unique ID, name and description.
2. Drop the file into Publisher. Review the checks and try it with sample input.
3. Choose **Publish locally**. The manifest stays in this browser profile on this origin. Clearing site data removes it. Download a copy to share or back it up.

Only the maintainer can release shared utilities. Review the exported file, save it as `registry/<id>.couldya.json`, then build and release the static site. Shared entries take priority over local IDs. The included [image converter](registry/image-converter.couldya.json) follows this same format. Local publishing never writes to the repository.

## Package format

Version 1 accepts UTF-8 JSON up to 16 KiB. See the [schema](packages/protocol/index.ts) and [text example](registry/examples/text-cleaner.couldya.json). The ID uses lowercase letters, digits and internal hyphens, beginning with a letter. Keep permissions empty.

- **Text** applies up to ten ordered operations to lines of text. Input is limited to 200,000 UTF-16 code units. Line endings become LF. Sorting follows JavaScript string order.
- **Image** offers one or more output formats and a default quality. PNG, JPEG and WebP support depends on browser codecs. Use still images up to 20 MiB, 25 megapixels and 16,384 pixels per side. JPEG flattens transparency onto white. Animation and metadata may be lost.

- **Function** describes a form with text, number, choice and checkbox fields. Its JavaScript body reads `values` and returns plain text. Author examples travel with the package. Functions can be shared directly and saved locally.
- **Script** accepts a synchronous JavaScript function body in `recipe.source` (up to 12,000 UTF-16 code units). Read `text` and return a string. Both input and output are limited to 200,000 UTF-16 code units. For example, try `{"kind":"script","source":"return text.split('').join(' ');"}` as a recipe. See the [word counter package](registry/word-counter.couldya.json) or [run it](https://onlyfuncs.com/#/catalog/word-counter).

## Execution limits

The host generates controls. Built-in operations run in a disposable Web Worker with a 20-second deadline. Large images can still exhaust memory during decoding, before the dimension check.

Scripts and functions run only on request, in a fresh [QuickJS WebAssembly interpreter](https://github.com/justjake/quickjs-emscripten) inside a separate disposable worker. The guest receives only the declared text or form values. We provide no host callbacks, module loader, DOM, network, clipboard or device APIs. The interpreter gets an 8 MiB allocation budget, a 256 KiB stack limit and a one-second interrupt deadline. A separate five-second worker timer covers startup and execution. These are execution limits, not caps on total browser memory or hard real-time guarantees.

The script runner is experimental. Package checks validate structure and permissions. They do not prove the code correct or trustworthy. Inspect the source before running an unfamiliar package and treat output as untrusted text.

Input files, pasted text and results stay in memory during use. The production build bundles fonts and worker code and disables network connections via Content Security Policy. The initial page load still requires the static host. Development mode uses Vite's live connection.

## Verify and build

```sh
npx playwright install chromium
npm run build
npm run test:e2e
npm run preview
```

Build runs unit tests, validates packages, checks TypeScript, runs the public SDK against synthetic fixtures in an offline browser and generates `dist/`. The end-to-end tests serve that build on loopback. On Windows with Edge installed, set `$env:BROWSER_CHANNEL='msedge'` in PowerShell before building and testing to skip the Chromium download.

Serve `dist/` over HTTPS or localhost. The production build generates `tools/<id>/` and [sitemap.xml](https://onlyfuncs.com/sitemap.xml) from shared manifests and [synthetic examples](registry/examples.json). Add an example and [checks](registry/fixtures.mjs) when releasing a new shared utility. The publisher lives at `#/` and existing `#/catalog/<id>` links still work.

Pushes to `master` trigger the [Pages workflow](.github/workflows/pages.yml). Only the built `dist/` directory is deployed after unit tests, type checking and browser tests pass.

[MIT](LICENSE)
