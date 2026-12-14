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

## Next

- [ ] Before third-party publishing, define publisher namespaces, immutable release identifiers and how clients approve changes to trusted code.
- [ ] v0.5 — Show versioned test results and distinguish platform checks from author claims.
- [ ] Before enabling connected utilities, label network reads, external processing and sensitive permissions separately. Require consent before handing over data.
- [ ] v0.9 — Add offline cold starts and distinguish them from running a loaded page offline.
