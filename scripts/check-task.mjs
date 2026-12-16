import { readFileSync } from "node:fs";
import { prepareTaskPage } from "@couldya/sdk/tasks";
import catalog from "@couldya/registry" with { type: "json" };
import tasks from "@couldya/registry/tasks" with { type: "json" };

// Local preflight only. Never fetch, run a package or publish a proposal.
try {
  const raw = JSON.parse(readFileSync(0, "utf8"));
  const page = prepareTaskPage(raw, catalog.tools);
  if (tasks.some((t) => t.slug === page.slug || t.route === page.route))
    throw Error("This slug or destination is already listed.");
  console.log(JSON.stringify({ published: false, page }, null, 2));
} catch (error) {
  console.error(
    error instanceof SyntaxError
      ? "Supply one JSON task proposal on stdin."
      : error.message,
  );
  process.exitCode = 1;
}
