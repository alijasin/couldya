# Couldya to-do list

Use this for concrete work and feedback. The [roadmap](ROADMAP.md) covers the longer term.

## v0.2 field notes

- [x] Publish on GitHub Pages with automated browser tests.
- [x] Confirm image conversion on a real Solana Seeker. First tester reported success.
- [x] Record the camera issue. The file picker on the Seeker only offered existing pictures.

## v0.3 — Local execution and privacy

- [x] Show an airplane-mode badge with an explanation before people select a file.
- [x] Offer photo capture on mobile while retaining the existing file picker.
- [x] Run independently authored text utilities with no host capabilities, a memory budget and a deadline.
- [x] Include a [word counter](registry/word-counter.couldya.json) whose algorithm lives entirely in the package.
- [x] Test offline operation, denied capabilities, timeouts and recovery.
- [ ] Recheck camera launch on a physical Seeker. Browser emulation only covers the capture request.

## v0.4 — Protocol first

- [x] Separate the web app, engine, package protocol, SDK and registry.
- [x] Publish machine-readable manifests and a schema alongside a standalone browser SDK.
- [x] Include a second client that can discover and run a utility without React.

## v0.5 — Evidence and scorecards

- [x] Generate build checks for reviewed packages and expose them via `catalog.quality(tool, evidence)`. See [build checks](docs/protocol.md#build-checks).
- [x] Show offline, versioned test results from the public SDK on utility pages and previews. Treat missing or stale results as unknown.
- [x] Ship [Compare lists](registry/compare-lists.couldya.json) with edge-case fixtures and offline checks in both clients.
- [ ] Define a repeatable benchmark before displaying any speed comparisons.

## v0.6 — Discovery

- [x] Add SDK-first catalog search and filters with keyboard and touch support.
- [x] Generate stable public pages and a sitemap for shared packages only.
- [x] Check that shared pages feature runnable examples and preserve existing catalog links.

## v0.7 — Agent access

- [x] Publish a compact discovery index and test three deterministic tasks from a fresh browser client, including offline execution.
- [x] Let clients fetch just the selected manifest and verify it against the discovery entry before execution.
- [x] Run reviewed shared text tools from a [local CLI](apps/cli/couldya.mjs) with bounded input and the offline browser SDK.
- [x] Let an agent pin a selected manifest digest between CLI discovery and execution. Reject changed packages before consuming input.
- [x] Add a [JSON minifier](registry/json-minifier.couldya.json) that preserves large integers, duplicate keys and string escapes. Test pinned CLI execution and offline use in the browser.
- [x] Reject oversized text edits in the web runner without running a truncated prefix. Test recovery offline.
- [x] Run each text example offline in the [standalone SDK client](docs/example.html). Preserve separate drafts and cancel outdated runs.
- [x] Search local discovery metadata from the CLI with the SDK's catalog matching rules. Preserve pins through selection.
- [ ] Test independent agent discovery on three concrete tasks. Compare setup, time and successful outputs against local alternatives.
- [ ] Define a local MCP adapter that preserves explicit execution, worker limits and per-tool permissions.

## Next

- [ ] Explore portable identity as a utility. Decide what a user can export between clients and how to keep identity optional.
- [ ] Before third-party publishing, define publisher namespaces, immutable release identifiers and how clients approve changes to trusted code.
- [ ] Before enabling connected utilities, label network reads, external processing and sensitive permissions separately. Require consent before handing over data.
- [ ] v0.9 — Add offline cold starts and distinguish them from running a loaded page offline.
