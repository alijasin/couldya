# Couldya to-do list

Use this for concrete work and feedback. The [roadmap](ROADMAP.md) covers the longer term.

**Next up** — Find one genuine recurring task, have an agent create an unlisted function, and see whether someone else can check and reuse it without help.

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
- [x] Implement local MCP `search` and `inspect` using SDK metadata and versioned evidence. Return the manifest hash and show unknown evidence explicitly. Neither operation starts a worker.
- [x] Implement `run` for authorized, pinned text utilities. Reuse SDK verification, input bounds, cancellation and worker isolation. Test stale pins, denied execution and errors that must keep input private.
- [x] Document prerequisites, setup and what the agent host can see. Verify all three text examples with a [fresh MCP client](tests/mcp.spec.ts), network calls blocked in the test server and offline browser contexts.

## v0.8 — Create and share

- [x] Generate strict image recipes, settings-only links and portable packages with the public SDK.
- [x] Measure output bytes, preserve dimensions and report a missed target. Allow remixing without changing the original link.
- [x] Add optional dimensions, proportional fit, white padding, custom crops, optional file caps, quality controls and PNG output. Test the exported package and v1 links offline.
- [x] Address the first agent trials. Keep the browser URL synchronized, separate JSON errors from copyable output and expose manifest verification instructions in discovery.
- [x] Put editable width, height, maximum KB and format in the same editor for the catalog converter and shared links. The Seeker tester could convert a file but missed these controls.
- [ ] Try a 400 × 500 JPEG up to 100 KB from the catalog on a physical phone without coaching. Check the downloaded file. Have a second person change the cap to 75 KB via the shared link.
- [ ] Check physical phone sharing and remixing in both directions. Try a large camera photo and a target too small to meet.
- [ ] After the phone trial, design explicit local file selection for image MCP use without granting broad filesystem access.

## v0.9 — Creation, distribution and evidence

- [x] Support custom forms, bounded functions, unlisted links and portable packages in the protocol, SDK and browser.
- [x] Let agents create functions over MCP. Replay two [agent trials](evals/README.md#function-creation-trials) in the offline browser with independent cases.
- [ ] Check whether chat clients preserve long links and whether recipients can recover with a downloaded package.

- [ ] Find two recurring tasks outside image conversion and test whether a second person reuses the settings. Record the current alternative and where sharing helps.
- [x] Support [public listing requests](CONTRIBUTING.md), attribution, pinned remix parents and independent checks. Replay discovery through MCP.
- [ ] Observe a real contributor following the GitHub process. Check whether a second person finds the listing using their own words and completes the task.
- [ ] Accept an outcome as a test case independently of an implementation. Start with a shared size, dimensions and format check for image recipes.

- [ ] Record baseline search results for task queries without the brand name. Include “minify JSON without losing large integers” and “compare two lists offline”.
- [x] Generate a static homepage with direct utility links and an agent setup link. Test navigation without JavaScript and verify sitemap coverage.
- [ ] Give each utility page an example that demonstrates why someone would choose it. Check crawler access, indexing and search visibility separately.
- [ ] Prepare GitHub, npm and MCP Registry listings. Track each public URL and test the path from listing to first run on a clean machine.

## v0.9 — Independent trials and launch checks

- [ ] Prepare synthetic inputs and expected outputs for comparing two lists, minifying JSON with large integers and counting words in mixed whitespace.
- [ ] Run each task in fresh sessions with Couldya connected, named only or unmentioned. Keep alternatives available. Record discovery route, choice, setup, time, correctness and failures. Compare with a local solution.
- [ ] Watch first-time users complete real tasks on phone and desktop. Review keyboard and screen reader access, worker isolation and startup performance.
- [ ] Add offline cold starts and test a fresh launch separately from running an already loaded page offline.

## v1.0 — Launch

- [ ] Document independent, unaided completion across several recurring tasks. Include a concrete benefit over the existing alternative and evidence of reuse.
- [ ] Verify each shared utility has inspectable source, a runnable example and matching test evidence. Check setup and contribution instructions from a clean checkout.

## v1.x and beyond

- [ ] Use a requested utility to test agent-assisted package creation, local validation and a human-reviewed GitHub submission.
- [ ] Explore portable identity as a utility. Decide what a user can export between clients and how to keep identity optional.
- [ ] Before third-party publishing, define publisher namespaces, immutable release identifiers and how clients approve changes to trusted code.
- [ ] Before enabling connected utilities, label network reads, external processing and sensitive permissions separately. Require consent before handing over data.
