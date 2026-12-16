# OnlyFuncs roadmap

Build once. Run locally. Share the result.

Our [founding principles](PHILOSOPHY.md) apply throughout. The [demo](https://onlyfuncs.com/) is open for early testing. Our [to-do list](TODO.md) tracks current work and feedback. Later milestones describe our direction, with less certainty further out.

**Current milestone — v0.9, create and reuse functions.** Can someone turn a task the host never anticipated into a working utility that another person can inspect, check and reuse? Keep unlisted packages separate from the reviewed tools in the [catalog](https://onlyfuncs.com/#/catalog). The physical phone trial from v0.8 remains open.

## v0.1–0.6 — Shipped

| Version | What works |
| --- | --- |
| 0.1 | Local publisher, recipe format, catalog, image converter and text cleaner starter |
| 0.2 | Public deployment, automated releases and a successful image conversion on a Solana Seeker |
| 0.3 | Isolated text scripts with memory and time limits. Loaded utilities run offline. |
| 0.4 | Package schema, public SDK, machine-readable catalog and [independent HTML client](https://onlyfuncs.com/api/v1/example.html) |
| 0.5 | Mobile scorecards with checks tied to a specific manifest and runner build |
| 0.6 | Catalog search, input filters, permanent utility pages, runnable examples and a sitemap |

## v0.7 — Can an agent use OnlyFuncs?

The [discovery index](https://onlyfuncs.com/api/v1/discovery.json) lets a client search metadata before loading code. The [local CLI](docs/protocol.md#local-cli) can pin a selection to the exact manifest reviewed.

The [local Model Context Protocol (MCP) adapter](docs/protocol.md#local-mcp) uses the same SDK. One setup command builds the artifacts and prints the configuration for a compatible client. Execution requires an explicit startup flag.

- `search` finds candidates by task, with no execution.
- `inspect` shows input and output types, limits, permissions, cost, version, manifest hash and matching test evidence.
- `run` executes an explicitly authorized selection in the bounded local worker. A changed manifest requires a fresh decision.

**Verified locally.** A fresh MCP client ran all three text examples offline after setup. Tests also cover denied execution, changed selections and cancellation. The agent host can see tool arguments and results even when a utility runs locally.

## v0.8 — Can someone else reuse a solution?

The first Seeker trial exposed a gap. Conversion worked, but the tester couldn't find the dimensions and file limit. Use one editor for the catalog converter and shared links. Put those fields next to the format and make sharing optional. Test this flow before adding image execution to MCP.

An organizer specifies an image format, dimensions and size limit. A recipient opens the link, chooses a local photo and gets a file within the limit or a clear explanation of the miss. They can remix the settings and share a new link. Each link carries settings only. Public indexing requires a separate review.

**Ready when** a first-time user can find the controls unaided and two people on different devices can exchange and adjust settings without accounts, sharing their files or editing JSON. Verify offline operation after loading. Check actual bytes and dimensions on both devices.

## v0.9 — Will people and agents find and reuse OnlyFuncs?

In v0.9.0, [two agents](evals/README.md#function-creation-trials) generated unlisted functions through MCP. Authors can define the form, logic and examples. Recipients can supply independent cases in the browser or SDK. This demonstrates creation with a known connection.

Test the same idea on recurring tasks drawn from real requests. Record who needed the result, how they did it before and whether anyone reused the settings. A successful conversion alone tells us little about demand for sharing.

v0.9.1 adds [public listing requests](CONTRIBUTING.md), independent checks and discovery through MCP. In a [connected trial](evals/README.md#reuse-trial-in-v091), two fresh agents reused earlier contributions and one created a new function. Group solutions by task. Give credit for reusable tests as well as implementations. Keep author history, measured results and recommendations separate.

Make the homepage useful without JavaScript. Link directly to each utility and show what it solves, a working example, privacy limits and a path to the SDK or MCP setup. Start with specific tasks such as minifying JSON without rounding large integers.

Work on two routes in parallel. For search and answer engines (SEO and AEO), make pages easy to crawl and check which task queries surface them. For developers and agent clients, make the integration easy to find through GitHub, npm and the MCP Registry. Record which listings are actually live.

**Ready when** a crawler can follow ordinary links from the homepage to every shared utility and a developer can follow a public listing through setup to a successful run. Record baseline search results for task queries that omit the OnlyFuncs name. Track indexing and ranking separately from page availability.

### Would an independent agent choose OnlyFuncs?

Use the same three realistic tasks in fresh sessions. Keep the model, task wording and available alternatives consistent, including the option to write a script. Start testing tool choice as soon as MCP works. Test unaided discovery once there are public routes to find us.

| Starting point | What we want to learn |
| --- | --- |
| Already connected, no prompt to use OnlyFuncs | Does the agent choose the right utility and produce a correct result? |
| Given the name only | Can it find trustworthy setup instructions, request approval and connect? |
| Given the task only | Does it discover OnlyFuncs on its own? Where did it look first? |

**Ready when** we can explain where each attempt succeeded or failed and compare setup effort, time and correctness against a local alternative. Record whether the agent even looked for a tool. If it solved the task directly, improving search rankings alone would have made little difference. Run a human beta alongside this work, including accessibility, security, performance and offline cold starts.

## v1.0 — A dependable utility platform

Launch when independent users can complete several recurring tasks without coaching and we can show where reuse saves work. Require a stable package specification, local execution by default, documented agent access, inspectable source and test results. Prioritize recurring tasks where OnlyFuncs saves work or avoids a demonstrated error. People can run browser tools without an account or installation. External contributors can submit packages through GitHub.

## v1.x — Earn repeat use

Stay on 1.x while we establish reach. Keep shipping useful releases, fixing failures and improving discovery. The audience goal belongs here so we can launch 1.0 when the product is ready.

- **Human discovery.** Pick one task at a time. Share a working example where people already ask for help with it. Learn how they describe the problem and improve the page accordingly.
- **Agent discovery.** Repeat the v0.9 experiments as tools and distribution channels change. Track which routes lead to a second successful use.
- **Agent-assisted publishing.** Once users request missing tools, demonstrate an agent creating a package, testing it locally and proposing it for human review through GitHub.
- **Retention.** Look for a second successful use on another day. Track where discovery, setup or execution breaks down. Visits, crawler requests, stars and our own test runs don't count as returning users.
- **Privacy.** Use voluntary feedback or opt-in reporting. Keep input files, prompts and outputs private. Report users, installations and agent integrations separately, and label estimates clearly.

**Review v2 readiness when 100 people outside our own circle have returned to use OnlyFuncs.** Also look for independent repeat use through agent clients and requests from external creators to publish. If demand is weak, improve the existing tools and distribution before taking on marketplace costs.

## v2.0 — Independent publishing

Open publishing to people and agents with creator identities, provenance, automated reviews, community feedback, versioning, forks and permission controls. Explore optional tips and paid utilities under the founding principles.

Explore a machine-readable list of unsolved tasks for creators and agents. Start with curated public requests, a reproducible example and acceptance checks. Keep private searches and user inputs out of the list. Validate demand and repeat use before considering compensation.

Later, test a bounty program. A requester specifies constraints and synthetic acceptance cases. A creator or agent submits a function. Independent checks and requester review decide acceptance. Start without funds. Define dispute handling, attribution, duplicate claims, funding and payout rules before considering real rewards. Acceptance does not grant a public listing or a reputation score.

Success means outside contributors publish more useful utilities than the maintainers do.

## v3.0 — Compose workflows

Connect compatible inputs and outputs into reproducible, shareable workflows. Explore natural-language planning, local inference and user-selected models. A request to turn holiday photos into a printable album might combine deduplication, grouping, resizing and layout.

Success means users solve problems we never designed a single utility for.

## v4.0–9.0 — Research directions

| Version | Possible direction |
| --- | --- |
| 4.0 | Personal libraries and private workspaces |
| 5.0 | Execution across devices the user owns |
| 6.0 | Federated catalogs and self-hosted registries |
| 7.0 | Formal verification and proof-carrying packages |
| 8.0 | Autonomous maintenance with reviewable changes |
| 9.0 | Interoperability with other agent ecosystems |

## v10.0 — From intention to execution

A person or agent describes an outcome. OnlyFuncs finds, composes or helps create a solution, weighing correctness, privacy, cost, performance, reputation, permissions and hardware compatibility. It runs with authorization. The creator can choose to share the result with everyone.
