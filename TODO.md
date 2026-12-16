# OnlyFuncs to-do list

Use this for concrete work and feedback. The [roadmap](ROADMAP.md) covers the longer term.

**Next up** — Test one complete handoff before promoting OnlyFuncs. Can someone open a link, get the right result and pass a useful version on without our help? Start with a photo and repeat with an agent-created function. Fix the failures before expanding the catalog.

## v0.9 — Product readiness

- [x] Discover and inspect images over MCP and create an exact-size link with the public SDK. Keep files on the recipient's device. Test an offline 300 × 300 JPEG handoff.
- [x] Put task search and direct shortcuts first on the homepage. Check offline keyboard and mobile navigation, including the dedicated Publisher route.
- [x] Add local task search to the SDK, web and MCP. Verify “make a picture 300x300”, “split into teams”, “list differences” and unsupported requests.
- [x] Separate local example results from published build tests. Show author and reviewer cases through the SDK, MCP inspection and mobile scorecards.
- [x] Show live crop framing with the public SDK. Check pixels offline on both axes and clear the measured download whenever inputs change.
- [ ] Design optional presets for approved fields. A teacher needs three groups and duplicate removal without sending a roster. Review privacy before changing what links contain.
- [x] Edit choices through the SDK and web editor. Verify an offline 20-pack remix with a fresh recipient and name affected examples when replacing a choice.
- [x] Add a public dropdown option through read-only MCP using a pinned reviewed parent. Replay the ten-group task with an offline browser recipient and synthetic names.
- [x] Add Find duplicate lines with counts, original line numbers, nine fixtures and checks for SDK search, MCP, CLI and offline phone use.
- [x] Make declared script warnings machine-readable in the SDK and MCP. Test JSON coordinates, quoted lookalikes, duplicate-line limits and private parser errors.
- [x] Convert CSV to JSON rows without coercing IDs or dropping repeated headers. Check offline recovery, SDK and MCP discovery, quoting, row widths and limits.
- [x] Respect explicit conversion direction in task search across the SDK, web and MCP. Preserve unordered keyword search and prevent Enter opening a reversed match.
- [x] Format JSON for review with exact token preservation. Check expansion limits, offline mobile correction, MCP discovery and an SDK round trip through the minifier.
- [x] Recognize natural requests to format or compact JSON in task mode. Check literal priority, unsupported constraints, mobile keyboard selection and MCP match explanations.
- [x] Find duplicate JSON keys before parsing discards values. Verify scoped, decoded names, position-only reports, the key limit, SDK and MCP discovery and offline mobile correction.
- [x] Give Compare lists declared diagnostics for missing or extra separators. Check correction on mobile and structured agent feedback while preserving raw output.
- [ ] Add original local utilities for recurring tasks with independent cases, human examples, task keywords and agent discovery. Compare each with a direct solution. Repeat fresh-agent trials after fixes.

- [ ] Start on the homepage with a task in mind. Check that a first-time visitor can find a tool, understand what stays local and tell how to create or share a variation. Record where they hesitate on phone and desktop.
- [ ] Try a speaker headshot handoff. An organizer shares [a 500 × 500 JPEG recipe capped at 299 KB](https://onlyfuncs.com/#/image/v2/jpeg/299/auto/500x500/crop/50/50). A recipient adjusts the crop, downloads the file and checks the actual format, dimensions and bytes. Repeat the physical phone and impossible-target checks under v0.8.
- [ ] Find a genuine recurring task, have an agent create an unlisted function and give a second person only the link. Can they inspect it, check an example, use their own inputs and share an edit without changing the original? Check that chat preserves the link and a downloaded package works if it breaks.
- [ ] Check that sharing excludes private inputs and results. Have the recipient explain what the link exposes, what an agent host can see and which action requests a public listing.
- [ ] Try a broken link, invalid input and an impossible output limit. Check for an actionable explanation, no stale result and a way to retry without starting over.
- [ ] Record the outcome, the existing alternative and any coaching needed. Fix blockers, add regression tests and repeat with a fresh participant. Start wider distribution once both handoffs work unaided and we can say what reuse saved.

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

## v0.9 — Creation and evidence

- [x] Support custom forms, bounded functions, unlisted links and portable packages in the protocol, SDK and browser.
- [x] Let agents create functions over MCP. Replay two [agent trials](evals/README.md#function-creation-trials) in the offline browser with independent cases.
- [ ] Find two recurring tasks outside image conversion and test whether a second person reuses the settings. Record the current alternative and where sharing helps.
- [x] Support [public listing requests](CONTRIBUTING.md), attribution, pinned remix parents and independent checks. Replay discovery through MCP.
- [ ] Observe a real contributor following the GitHub process. Check whether a second person finds the listing using their own words and completes the task.
- [ ] Accept an outcome as a test case independently of an implementation. Start with a shared size, dimensions and format check for image recipes.

## v0.9 — Distribution after the handoff trials

### Sharing and search

- [x] Generate reviewed task pages, a public task index, MCP inspect links and sitemap entries. Start with photo submissions, square portraits and volunteer teams. Give recipients copyable instructions and creators an offline proposal draft.
- [ ] Repeat the unbranded JPEG discovery trial after checking index coverage. Compare the chosen page with the original 175 KB baseline. Test whether a recipient can follow the shared instructions without coaching.

- [ ] Make creating, sharing and remixing easy to find on the homepage. Demonstrate a complete handoff with a working example and a clear way to change the settings.
- [ ] Test one-to-many sharing with an organizer who already sends file requirements. See whether multiple recipients succeed with the same link and whether anyone passes on a variation. Use voluntary feedback without tracking shared links.
- [x] Generate a static homepage with direct utility links and an agent setup link. Test navigation without JavaScript and verify sitemap coverage.
- [ ] Verify site ownership in Google Search Console and submit [the sitemap](https://onlyfuncs.com/sitemap.xml) with approval. Check crawl access, indexing and rankings separately.
- [ ] Give each utility page a specific task, a worked example, limitations and a reason to choose it. Record dated search and answer-engine results for unbranded queries such as “minify JSON without losing large integers” and “compare two lists offline”.

### Agent installation and discovery

- [x] Package a one-command read-only MCP install. Test outside the checkout with an empty npm cache, no network and no browser runner. Verify search, inspection, a shareable link and rejection of execution.
- [ ] Repeat the HTTPS install on a fresh machine and connect a first-time agent without coaching. Check Windows and Unix client paths.
- [ ] Prepare the GitHub quick start, npm package and [official MCP Registry](https://registry.modelcontextprotocol.io/) metadata. With approval, publish to npm, register the server and verify each public route through a successful first use.
- [x] Bundle the [OnlyFuncs agent skill](skills/onlyfuncs/SKILL.md) and link it from discovery.
- [ ] Test independent skill installation and consider an external skill listing after approval. Document installer telemetry and how to opt out.
- [ ] Record the first independent user who discovers OnlyFuncs without a direct introduction and completes a task. Ask how they found it and whether they used someone else's work. Keep this separate from installs, page views and our own trials.

## v0.9 — Independent trials and launch checks

- [ ] Prepare synthetic inputs and expected outputs for comparing two lists, minifying JSON with large integers and counting words in mixed whitespace.
- [ ] Run each task in fresh sessions with OnlyFuncs connected, named only or unmentioned. Keep alternatives available. Record discovery route, choice, setup, time, correctness and failures. Compare with a local solution.
- [ ] Watch first-time users complete real tasks on phone and desktop. Review keyboard and screen reader access, worker isolation and startup performance.
- [ ] Add offline cold starts and test a fresh launch separately from running an already loaded page offline.

## v1.0 — Launch

- [ ] Document independent, unaided completion across several recurring tasks. Include a concrete benefit over the existing alternative and evidence of reuse.
- [ ] Verify each shared utility has inspectable source, a runnable example and matching test evidence. Check setup and contribution instructions from a clean checkout.

## Audience-specific clients

- [ ] Try one shared frontend with independent locale, audience and theme settings. Compare a task-first view for teachers with a builder view for authors. Test translated copy, regional number formats and different navigation without changing the underlying function.
- [ ] Keep an agent-facing entry point optimized for discovery, examples, evidence and handoff links. Verify all clients share the same IDs, SDK, execution rules, permissions and results. Decide whether separate deployments add value after testing these views.
- [ ] Test vocabulary with new users. Try “function” for a reusable tool and “preset” for its saved settings. Preserve existing protocol fields and URLs.

## v1.x and beyond

- [ ] Prioritize the [ten distribution utility candidates](TOOLS-TODO.md) by real handoffs. Test the first one before expanding the catalog.
- [ ] Evaluate creator profiles, attribution and reputation from reproducible checks and independent reuse. Keep promotion separate from quality.
- [ ] Evaluate payment rails, creator compensation, costs and abuse before any paid experiment. No payment or credential collection in the current product.
- [ ] Later, pilot request bounties with public constraints, synthetic cases and objective acceptance criteria. Separate acceptance, listing and any payment.

- [ ] v2.0 experiment: expose curated unsolved tasks to agents with public acceptance examples, reuse checks and a way to propose solutions. Exclude private queries. Decide on incentives separately.

- [ ] Use a requested utility to test agent-assisted package creation, local validation and a human-reviewed GitHub submission.
- [ ] Explore portable identity as a utility. Decide what a user can export between clients and how to keep identity optional.
- [ ] Before third-party publishing, define publisher namespaces, immutable release identifiers and how clients approve changes to trusted code.
- [ ] Before enabling connected utilities, label network reads, external processing and sensitive permissions separately. Require consent before handing over data.
