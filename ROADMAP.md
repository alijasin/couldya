# Couldya roadmap

Build once. Run locally. Share the result.

Our [founding principles](PHILOSOPHY.md) apply throughout. The [demo](https://alijasin.github.io/couldya/) is open for early testing. Our [to-do list](TODO.md) tracks current work and feedback. Later milestones describe our direction, with less certainty further out.

## v0.x — Build the foundation and start reaching users

| Version | Product | How people and agents find or evaluate it |
| --- | --- | --- |
| 0.1 | Local publisher, recipe format, catalog, image converter and text cleaner | Public source and downloadable examples |
| 0.2 | Public deployment, automated releases and mobile testing | Publish a live demo and a short walkthrough. Invite early testers with a real task. |
| 0.3 | Isolated execution for independently authored utilities | Document the execution model, permissions and limits. |
| 0.4 | Protocol-first architecture, developer SDK and machine-readable specification | Publish a catalog and a reference client independent of React. |
| 0.5 | Automated tests, benchmarks and quality scorecards | Show versioned results and known limitations on each utility page. |
| 0.6 | Search, categories and permanent utility URLs | Give each task an indexable page with sample inputs, outputs and a direct way to try it. Publish a sitemap. |
| 0.7 | Machine-readable discovery and local execution through MCP | Publish setup instructions and a searchable catalog with schemas, permissions and costs. Submit to relevant registries and test discovery from a fresh client. |
| 0.8 | Agent-assisted publishing and validation | Demonstrate an agent creating, testing and proposing a package for review. |
| 0.9 | Security review, accessibility, offline installation and performance | Run a public beta. Watch first-time users and agents attempt tasks without coaching. |

## v1.0 — A dependable utility platform

Release when 25 useful utilities work through a stable package specification, with local execution by default, documented agent access, inspectable source and test results. People can run browser tools without an account or installation. External contributors can submit packages through GitHub.

## v1.x — Earn repeat use

Stay on 1.x while we establish reach. Keep shipping useful releases, fixing failures and improving discovery. The audience goal belongs here so we can launch 1.0 when the product is ready.

- **Human discovery.** Pick one task at a time. Share a working example where people already ask for help with it. Learn how they describe the problem and improve the page accordingly.
- **Agent discovery.** Test whether an agent with access to the catalog can find the right tool from a plain-language request, inspect its permissions and produce a correct result. Separately test how developers discover and connect Couldya in the first place.
- **Retention.** Look for a second successful use on another day. Track where discovery, setup or execution breaks down. Visits, crawler requests, stars and our own test runs don't count as returning users.
- **Privacy.** Use voluntary feedback or opt-in reporting. Keep input files, prompts and outputs private. Report users, installations and agent integrations separately, and label estimates clearly.

**Review v2 readiness when 100 people outside our own circle have returned to use Couldya.** Also look for independent repeat use through agent clients and requests from external creators to publish. If demand is weak, improve the existing tools and distribution before taking on marketplace costs. The number triggers a review, not an automatic launch.

## v2.0 — Independent publishing

Open publishing to people and agents with creator identities, provenance, automated reviews, community feedback, versioning, forks and permission controls. Explore optional tips and paid utilities under the founding principles.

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

A person or agent describes an outcome. Couldya finds, composes or helps create a solution, weighing correctness, privacy, cost, performance, reputation, permissions and hardware compatibility. It runs with authorization. The creator can choose to share the result with everyone.
