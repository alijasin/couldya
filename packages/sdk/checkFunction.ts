import {
  functionCases,
  validateValues,
  type FunctionCase,
} from "@couldya/protocol";
import { run } from "@couldya/engine";
import { manifestSha256, runnerBuild } from "./catalog";
import { createFunction } from "./functions";

// Always run in fresh workers. These results belong to a single local check,
// never to the reviewed catalog. Pass independent examples as the second argument.
export async function checkFunction(
  value: unknown,
  cases?: FunctionCase[],
  { signal }: { signal?: AbortSignal } = {},
) {
  const { tool } = createFunction(value);
  const tests = functionCases.safeParse(
    cases === undefined ? tool.recipe.examples : cases,
  );
  if (!tests.success) throw Error("Provide one to five valid examples.");
  const inputs = tests.data.map((t) =>
    validateValues(tool.recipe.fields, t.values),
  );
  signal?.throwIfAborted();
  const digest = await manifestSha256(tool);
  const checks = [];
  for (const [i, test] of tests.data.entries()) {
    signal?.throwIfAborted();
    const actual = await run(tool, { values: inputs[i] }, { signal });
    checks.push({ name: test.name, passed: actual === test.expected });
  }
  return {
    scope: "local" as const,
    manifestSha256: digest,
    runnerBuild,
    origin: cases === undefined ? "package" : "caller",
    checks,
  };
}
