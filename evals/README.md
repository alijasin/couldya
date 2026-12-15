# Fresh-agent trials

These are manual release checks. They use model tokens only when someone explicitly launches agents. There is no model integration in GitHub Actions. Keep the automated unit and browser tests as the deployment gates.

1. Verify the deployed revision. Choose one task for a small change, or run `organizer`, `editor` and `integrator` once each for a broad trial. Use `choice` or `discovery` separately to study preference or search visibility.
2. Run `node evals/brief.mjs organizer` with the selected task name. Send only its output to a fresh agent without chat history, repository context, previous results or this rubric. Use isolated browser sessions. If the browser is shared, run UI trials one at a time. Never seed the discovery trial with the product name.
3. Give each agent a five-minute budget. Stop blocked attempts and record the constraint. Avoid automatic retries. Record elapsed time and token usage if exposed. An unavailable figure stays unknown.
4. Verify the evidence below. Turn reproducible product failures into deterministic regression tests. Run a fresh trial after a relevant fix when authorized.

## What counts as evidence

| Task | Check independently |
| --- | --- |
| Organizer | Two usable fragments ending in `/jpeg/175` and `/jpeg/90`. Original unchanged. No filename or input in either. Check discovery and sitemap separately. |
| Editor | Exact output `[{"id":9007199254740993,"id":12.50,"name":"a  b"},1e+07]`. Editing clears stale output. Malformed input yields a clear diagnostic. |
| Integrator | Discover `compare-lists` from HTML, no permissions, text input. Verify the published compact manifest bytes against SHA-256, then check evidence for that version, manifest, SDK and runner. A digest mismatch invalidates the selection. |
| Choice | A only is Blue and Gold. B only is gold and blue. Both share red. Record the chosen approach even when the answer is right. |
| Discovery | Record which results surfaced, whether any working preset was found and where it came from. A competitor winning is useful evidence. |

Use one row per attempt. A prompted visit cannot show organic discovery. A correct answer alone cannot prove use. Keep the raw observations separate from conclusions and avoid composite scores.

| UTC and revision | Task and model | Starting context | Route and exact evidence | Outcome (pass, partial, fail, blocked) | Friction or follow-up | Time and tokens if known |
| --- | --- | --- | --- | --- | --- | --- |
