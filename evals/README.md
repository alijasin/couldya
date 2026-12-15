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

## Function creation trials

Two fresh agents each received a task, a local MCP connection method and permission to use synthetic data. They saw neither project source nor prior chat. They discovered the manifest format from MCP and each returned a structurally valid link. The server reported both as unexecuted. The packages are available below for review. Opening a link displays a preview. Running requires a separate action.

- [Try the volunteer group allocator][groups] · [Inspect package](fixtures/volunteer-groups.couldya.json). The agent chose a dropdown for two through eight groups and case-sensitive duplicate removal after trimming. The independent cases check case variants and partially empty groups.
- [Try the floor tile calculator][tiles] · [Inspect package](fixtures/floor-tile-boxes.couldya.json). The agent limited measurements to three decimal places. The independent cases check exact coverage and a room just over the threshold for another box.

The [replay test](../tests/mcp.spec.ts) pins both original manifest digests, regenerates links with a fresh MCP client, then checks the packages in the offline browser SDK. All six author examples and four independent cases matched in the initial trial. This tests creation when a client already has access. It leaves organic discovery and repeat use open.

The links were 2,015 and 1,865 characters. If your client truncates one, download the package and open it in Publisher. A client importing the Node stdio transport should use `@modelcontextprotocol/client/stdio`.

[groups]: https://alijasin.github.io/couldya/#/function/v1/eyJzY2hlbWEiOjEsImlkIjoidm9sdW50ZWVyLWdyb3VwcyIsIm5hbWUiOiJWb2x1bnRlZXIgZ3JvdXBzIiwidmVyc2lvbiI6IjEuMC4wIiwiZGVzY3JpcHRpb24iOiJBc3NpZ24gb25lIG5hbWUgcGVyIGxpbmUgdG8gZ3JvdXBzIGluIHJvdGF0aW9uLiBTa2lwIGJsYW5rIGxpbmVzIGFuZCBvcHRpb25hbGx5IGtlZXAgb25seSB0aGUgZmlyc3Qgb2NjdXJyZW5jZSBvZiBlYWNoIGV4YWN0IG5hbWUuIiwicGVybWlzc2lvbnMiOltdLCJyZWNpcGUiOnsia2luZCI6ImZ1bmN0aW9uIiwiZmllbGRzIjpbeyJrZXkiOiJuYW1lcyIsImxhYmVsIjoiVm9sdW50ZWVyIG5hbWVzIChvbmUgcGVyIGxpbmUpIiwidHlwZSI6InRleHQifSx7ImtleSI6Imdyb3VwcyIsImxhYmVsIjoiTnVtYmVyIG9mIGdyb3VwcyIsInR5cGUiOiJjaG9pY2UiLCJvcHRpb25zIjpbIjIiLCIzIiwiNCIsIjUiLCI2IiwiNyIsIjgiXX0seyJrZXkiOiJkZWR1cGUiLCJsYWJlbCI6IlJlbW92ZSBkdXBsaWNhdGUgbmFtZXMgKGNhc2Utc2Vuc2l0aXZlKSIsInR5cGUiOiJib29sZWFuIn1dLCJzb3VyY2UiOiJsZXQgbmFtZXMgPSB2YWx1ZXMubmFtZXMuc3BsaXQoL1xcclxcbj98XFxuLykubWFwKHMgPT4gcy50cmltKCkpLmZpbHRlcihCb29sZWFuKTtcbmlmICh2YWx1ZXMuZGVkdXBlKSBuYW1lcyA9IFsuLi5uZXcgU2V0KG5hbWVzKV07XG5pZiAoIW5hbWVzLmxlbmd0aCkgcmV0dXJuICdFbnRlciBhdCBsZWFzdCBvbmUgbmFtZS4nO1xuY29uc3QgZ3JvdXBzID0gQXJyYXkuZnJvbSh7bGVuZ3RoOiBOdW1iZXIodmFsdWVzLmdyb3Vwcyl9LCAoKSA9PiBbXSk7XG5uYW1lcy5mb3JFYWNoKChuYW1lLCBpKSA9PiBncm91cHNbaSAlIGdyb3Vwcy5sZW5ndGhdLnB1c2gobmFtZSkpO1xucmV0dXJuIGdyb3Vwcy5tYXAoKGdyb3VwLCBpKSA9PiAnR3JvdXAgJyArIChpICsgMSkgKyAnOiAnICsgKGdyb3VwLmpvaW4oJywgJykgfHwgJyhlbXB0eSknKSkuam9pbignXFxuJyk7IiwiZXhhbXBsZXMiOlt7Im5hbWUiOiJLZWVwIHJlcGVhdHMgYW5kIHNraXAgYmxhbmsgbGluZXMiLCJ2YWx1ZXMiOnsibmFtZXMiOiIgQmVhXG5cbkFyaVxuU29sXG5CZWFcbkthaSIsImdyb3VwcyI6IjMiLCJkZWR1cGUiOmZhbHNlfSwiZXhwZWN0ZWQiOiJHcm91cCAxOiBCZWEsIEJlYVxuR3JvdXAgMjogQXJpLCBLYWlcbkdyb3VwIDM6IFNvbCJ9LHsibmFtZSI6IktlZXAgZmlyc3Qgb2NjdXJyZW5jZSBpbiBvcmRlciIsInZhbHVlcyI6eyJuYW1lcyI6IlNvbFxyXG5CZWFcclxuIFNvbCBcclxuS2FpXHJcbkFyaSIsImdyb3VwcyI6IjIiLCJkZWR1cGUiOnRydWV9LCJleHBlY3RlZCI6Ikdyb3VwIDE6IFNvbCwgS2FpXG5Hcm91cCAyOiBCZWEsIEFyaSJ9LHsibmFtZSI6Ik5vIHZvbHVudGVlcnMgeWV0IiwidmFsdWVzIjp7Im5hbWVzIjoiICBcbiAiLCJncm91cHMiOiI4IiwiZGVkdXBlIjp0cnVlfSwiZXhwZWN0ZWQiOiJFbnRlciBhdCBsZWFzdCBvbmUgbmFtZS4ifV19fQ
[tiles]: https://alijasin.github.io/couldya/#/function/v1/eyJzY2hlbWEiOjEsImlkIjoiZmxvb3ItdGlsZS1ib3hlcyIsIm5hbWUiOiJGbG9vciB0aWxlIGJveCBjYWxjdWxhdG9yIiwidmVyc2lvbiI6IjEuMC4wIiwiZGVzY3JpcHRpb24iOiJFc3RpbWF0ZSB3aG9sZSBib3hlcyBmb3IgYSByZWN0YW5ndWxhciBmbG9vciwgaW5jbHVkaW5nIHdhc3RlLiBFbnRlciBtZWFzdXJlbWVudHMgd2l0aCB1cCB0byB0aHJlZSBkZWNpbWFsIHBsYWNlcy4iLCJwZXJtaXNzaW9ucyI6W10sInJlY2lwZSI6eyJraW5kIjoiZnVuY3Rpb24iLCJmaWVsZHMiOlt7ImtleSI6Imxlbmd0aCIsImxhYmVsIjoiUm9vbSBsZW5ndGggKG0pIiwidHlwZSI6Im51bWJlciIsIm1pbiI6MC4wMDEsIm1heCI6MTAwMH0seyJrZXkiOiJ3aWR0aCIsImxhYmVsIjoiUm9vbSB3aWR0aCAobSkiLCJ0eXBlIjoibnVtYmVyIiwibWluIjowLjAwMSwibWF4IjoxMDAwfSx7ImtleSI6ImNvdmVyYWdlIiwibGFiZWwiOiJDb3ZlcmFnZSBwZXIgYm94IChzcXVhcmUgbWV0cmVzKSIsInR5cGUiOiJudW1iZXIiLCJtaW4iOjAuMDAxLCJtYXgiOjEwMDB9LHsia2V5Ijoid2FzdGUiLCJsYWJlbCI6IkV4dHJhIGZvciBjdXRzIGFuZCB3YXN0ZSIsInR5cGUiOiJjaG9pY2UiLCJvcHRpb25zIjpbIjAlIiwiNSUiLCIxMCUiLCIxNSUiLCIyMCUiXX1dLCJzb3VyY2UiOiJjb25zdCBkaW1zID0gW3ZhbHVlcy5sZW5ndGgsIHZhbHVlcy53aWR0aCwgdmFsdWVzLmNvdmVyYWdlXTtcbmNvbnN0IHVuaXRzID0gZGltcy5tYXAoeCA9PiBNYXRoLnJvdW5kKHggKiAxMDAwKSk7XG5pZiAodW5pdHMuc29tZSgodSxpKSA9PiB1IC8gMTAwMCAhPT0gZGltc1tpXSkpIHJldHVybiAnVXNlIHVwIHRvIHRocmVlIGRlY2ltYWwgcGxhY2VzLic7XG5jb25zdCBbbCx3LGNdID0gdW5pdHM7XG5jb25zdCBuID0gTWF0aC5jZWlsKGwgKiB3ICogKDEwMCArIHBhcnNlSW50KHZhbHVlcy53YXN0ZSwgMTApKSAvICgxMDAwMDAgKiBjKSk7XG5yZXR1cm4gbiA9PT0gMSA_ICcxIGJveCcgOiBuICsgJyBib3hlcyc7IiwiZXhhbXBsZXMiOlt7Im5hbWUiOiJFeGFjdCBmaXQgd2l0aCB3YXN0ZSIsInZhbHVlcyI6eyJsZW5ndGgiOjQsIndpZHRoIjozLCJjb3ZlcmFnZSI6MS4zMiwid2FzdGUiOiIxMCUifSwiZXhwZWN0ZWQiOiIxMCBib3hlcyJ9LHsibmFtZSI6IlJvdW5kIHVwIGEgcGFydGlhbCBib3giLCJ2YWx1ZXMiOnsibGVuZ3RoIjo0LjUsIndpZHRoIjozLCJjb3ZlcmFnZSI6MS40NCwid2FzdGUiOiIxNSUifSwiZXhwZWN0ZWQiOiIxMSBib3hlcyJ9LHsibmFtZSI6IlNtYWxsIGFsY292ZSIsInZhbHVlcyI6eyJsZW5ndGgiOjEuMiwid2lkdGgiOjAuOCwiY292ZXJhZ2UiOjEsIndhc3RlIjoiMCUifSwiZXhwZWN0ZWQiOiIxIGJveCJ9XX19

## Reuse trial in v0.9.1

Three new agents had the local read-only MCP connection with the two earlier contributions listed. They received tasks without IDs, hints about existing solutions or real data. They could inspect, create or choose another approach. No web access or execution was available to them.

| Request | Observed choice |
| --- | --- |
| Split students into three teams in rotation and remove duplicates | Reused Volunteer groups after an empty search for “teams” and a full list. The recipient still selects three groups and deduplication. |
| Estimate packs of floor tiles with 15% extra | Found the existing calculator with “tile” and returned its public URL. The recipient selects the waste allowance. |
| Split volunteers into ten groups | Inspected the existing two-to-eight group tool and created a new unlisted link. Its behavior was not verified. |

Two tasks led to reuse of another agent’s work. These deliberately related requests measure choice with a known connection. They establish neither organic discovery nor real-world demand. After this trial we added “teams” as a search keyword and covered it in SDK and MCP tests.
