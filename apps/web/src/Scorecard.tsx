import { useEffect, useRef, useState } from "react";
import {
  ChevronRight,
  CircleCheck,
  CircleHelp,
  FlaskConical,
  X,
} from "lucide-react";
import type { createCatalog, Tool } from "@couldya/sdk";
import evidence from "@couldya/registry/quality";

type Catalog = ReturnType<typeof createCatalog>;
type Result = Awaited<ReturnType<Catalog["quality"]>>;

export function Scorecard({
  tool,
  catalog,
  unlisted,
}: {
  tool: Tool;
  catalog: Catalog;
  unlisted?: boolean;
}) {
  // Changing even one field must discard the previous dialog and its evidence.
  return (
    <Report
      key={JSON.stringify([tool, unlisted])}
      tool={tool}
      catalog={catalog}
      unlisted={unlisted}
    />
  );
}

function Report({
  tool,
  catalog,
  unlisted,
}: {
  tool: Tool;
  catalog: Catalog;
  unlisted?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [result, setResult] = useState<Result>();
  useEffect(() => {
    if (unlisted) {
      setResult(null);
      return;
    }
    let active = true;
    catalog
      .quality(tool, evidence)
      .catch(() => null)
      .then((value) => {
        if (active) setResult(value);
      });
    return () => {
      active = false;
    };
  }, [catalog, tool, unlisted]);

  const count = result?.checks.length;
  const status =
    result === undefined
      ? "Checking results…"
      : result
        ? `${count} ${count === 1 ? "test" : "tests"} passed`
        : "Test results unknown";

  return (
    <>
      <button
        className="button score-trigger"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {result ? <FlaskConical size={17} /> : <CircleHelp size={17} />}
        {status}
        <ChevronRight size={16} />
      </button>
      <dialog
        ref={dialog}
        className="scorecard"
        aria-label="Couldya test results"
      >
        <div className="line">
          <h2>Couldya test results</h2>
          <button
            className="icon"
            aria-label="Close test results"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <p>
          {tool.name} · v{tool.version}
        </p>
        <h3 aria-live="polite">{status}</h3>
        {result ? (
          <>
            <ul>
              {result.checks.map((check, index) => (
                <li key={index}>
                  <CircleCheck aria-label="Passed" size={18} />
                  {check.name}
                </li>
              ))}
            </ul>
            <p>
              Couldya ran these examples in {result.browser} during the build.
              They cover only the cases listed here and don’t establish
              security.
            </p>
            <details>
              <summary>Build fingerprints</summary>
              <dl>
                <dt>Package · SHA-256</dt>
                <dd>{result.manifestSha256}</dd>
                <dt>Runner · SHA-256</dt>
                <dd>{result.runnerBuild}</dd>
                <dt>SDK · SHA-256</dt>
                <dd>{result.sdkSha256}</dd>
              </dl>
            </details>
          </>
        ) : (
          result === null && (
            <p>
              Couldya has no matching build results for this package and runner.
              A valid package can still have unknown test results.
            </p>
          )
        )}
      </dialog>
    </>
  );
}
