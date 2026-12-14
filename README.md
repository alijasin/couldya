<img src="assets/icon.svg" width="64" height="64" alt="">

# Couldya

[Open Couldya](https://alijasin.github.io/couldya/) · [Roadmap](ROADMAP.md) · [Founding principles](PHILOSOPHY.md)

Couldya runs small utilities in your browser. Open **Catalog → Image converter** to convert a photo, or try **Publisher → Text cleaner → Publish locally** to add your first utility.

## Try it on your phone

1. Open the [image converter](https://alijasin.github.io/couldya/#/catalog/image-converter) in your browser.
2. Tap **Choose image** and select a JPEG, PNG or WebP under 20 MB and 25 megapixels. A screenshot is a good first test.
3. Pick a different format, tap **Convert image**, then download the preview. Your original stays unchanged.

Once the page loads you can try this in airplane mode. Stay on the page until you're done. Reloading requires a connection. Local packages stay in the browser where you added them.

Found a problem? [Report it](https://github.com/alijasin/couldya/issues) with your device, browser and steps to reproduce. Leave private files out of public issues.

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

Only the maintainer can release shared utilities. Review the exported file, save it as `catalog/<id>.couldya.json`, then build and release the static site. Shared entries take priority over local IDs. The included [image converter](catalog/image-converter.couldya.json) follows this same format. Local publishing never writes to the repository.

## Package format

Version 1 accepts UTF-8 JSON up to 16 KiB. See the [schema](src/package.ts) and [text example](src/examples/text-cleaner.couldya.json). The ID uses lowercase letters, digits and internal hyphens, beginning with a letter. Keep permissions empty.

- **Text** applies up to ten ordered operations to lines of text. Input is limited to 200,000 UTF-16 code units. Line endings become LF. Sorting follows JavaScript string order.
- **Image** offers one or more output formats and a default quality. PNG, JPEG and WebP support depends on browser codecs. Use still images up to 20 MiB, 25 megapixels and 16,384 pixels per side. JPEG flattens transparency onto white. Animation and metadata may be lost.

The host generates controls and runs built-in operations in a disposable Web Worker with a 20-second timeout. Packages contain data only. Adding a new operation requires platform code review. A worker alone does not provide safe execution of arbitrary code. Large images can still exhaust memory during decoding, before the dimension check.

Input files, pasted text and results stay in memory during use. The production build bundles fonts and worker code and disables network connections via Content Security Policy. The initial page load still requires the static host. Development mode uses Vite's live connection.

## Verify and build

```sh
npm run build
npx playwright install chromium
npm run test:e2e
npm run preview
```

Build runs unit tests, validates catalog packages, checks TypeScript and generates `dist/`. The end-to-end tests serve that build on loopback. Set `BROWSER_CHANNEL=msedge` to use an installed Edge browser instead of downloading Chromium.

Serve `dist/` over HTTPS or localhost. The publisher lives at `#/` and the shared converter at `#/catalog/image-converter`.

Pushes to `master` trigger the [Pages workflow](.github/workflows/pages.yml). Only the built `dist/` directory is deployed after unit tests, type checking and browser tests pass.

[MIT](LICENSE)
