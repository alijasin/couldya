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

const groupTitles = {
  author: "Author examples",
  review: "Independent review cases",
  build: "Build checks",
};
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
        ? `${count} build ${count === 1 ? "test" : "tests"} passed`
        : unlisted
          ? "Unlisted · No build report"
          : "No matching build report";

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
        aria-label="OnlyFuncs test results"
      >
        <div className="line">
          <h2>OnlyFuncs test results</h2>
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
            {result.groups.map(({ origin, names }) => (
              <section key={origin}>
                <h3>
                  {groupTitles[origin]} · {names.length}
                </h3>
                <ul>
                  {names.map((name, index) => (
                    <li key={index}>
                      <CircleCheck aria-label="Passed" size={18} />
                      {name}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <p>
              OnlyFuncs ran these examples in {result.browser} during the build.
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
              {unlisted
                ? "This function is unlisted. You can check the author’s examples on this device. Those results stay local and do not create a published report."
                : "OnlyFuncs has no matching build results for this exact package and runner. A changed package or missing report can cause this. No failure was recorded here."}
            </p>
          )
        )}
      </dialog>
    </>
  );
}
