import { useEffect, useRef, useState } from "react";
import { Copy, Play, FlaskConical } from "lucide-react";
import {
  checkFunction,
  createFunction,
  editChoice,
  isFunction,
  parsePackage,
  prepareTaskPage,
  run,
  validateValues,
  maxText,
  type Field,
  type Listing,
  type FunctionTool,
  type Values,
} from "@couldya/sdk";
import { message, PrivacyBadge } from "./ui";

import { Sample } from "./Runner";
import examplesById from "@couldya/registry/examples";
type Report = Awaited<ReturnType<typeof checkFunction>>;
type Props = { tool: FunctionTool; listing?: Listing };

function controlValue(field: Field, input: Values[string]) {
  if (field.type !== "number") return input;
  return input === "" ? NaN : Number(input);
}

export function FunctionRunner({ tool, listing }: Props) {
  const { fields, source, examples } = tool.recipe;
  const [values, setValues] = useState<Values>(() =>
    Object.fromEntries(
      fields.map((f) => [
        f.key,
        f.type === "boolean" ? false : f.type === "choice" ? f.options[0] : "",
      ]),
    ),
  );
  const [touched, setTouched] = useState(false);
  const [output, setOutput] = useState<string>();
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expected, setExpected] = useState("");
  const [compare, setCompare] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  function clear() {
    setError("");
    setCopied(false);
    setOutput(undefined);
    setReport(undefined);
  }
  async function execute(checks: boolean) {
    if (active.current) return;
    clear();
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setBusy(true);
    try {
      if (checks) {
        const result = await checkFunction(tool, undefined, { signal });
        if (!signal.aborted) setReport(result);
      } else {
        const inputs = Object.fromEntries(
          fields.map((f) => [f.key, controlValue(f, values[f.key])]),
        );
        const result = await run(
          tool,
          { values: validateValues(fields, inputs) },
          { signal },
        );
        if (!signal.aborted && typeof result === "string") setOutput(result);
      }
    } catch (e) {
      if (!signal.aborted) setError(message(e));
    } finally {
      active.current = null;
      if (!signal.aborted) setBusy(false);
    }
  }
  return (
    <div className="runner function-editor">
      <PrivacyBadge image={false} />
      <small className="unreviewed">
        {listing ? "Reviewed function." : "Unreviewed function."} Check the code
        before running it and keep private information out.
      </small>
      <details className="source">
        <summary>View function code</summary>
        <p>
          This JavaScript receives only your form values. Treat its output as
          untrusted text.
        </p>
        <pre>{source}</pre>
      </details>
      {listing && (
        <Sample
          example={examplesById[tool.id as keyof typeof examplesById]}
          load={
            busy || touched
              ? undefined
              : () => {
                  clear();
                  setValues(examples[0].values);
                  setTouched(true);
                }
          }
        />
      )}
      <fieldset
        disabled={busy}
        onChange={() => {
          setTouched(true);
          clear();
        }}
      >
        {fields.map((f) => {
          const update = (v: string | boolean) =>
            setValues({ ...values, [f.key]: v });
          const value = values[f.key];
          if (f.type === "boolean")
            return (
              <label className="toggle" key={f.key}>
                <input
                  type="checkbox"
                  checked={value === true}
                  onChange={(e) => update(e.target.checked)}
                />
                {f.label}
              </label>
            );
          return (
            <label key={f.key}>
              {f.label}
              {f.type === "choice" ? (
                <select
                  value={String(value)}
                  onChange={(e) => update(e.target.value)}
                >
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : f.type === "number" ? (
                <>
                  <input
                    className="limit"
                    type="number"
                    autoComplete="off"
                    step="any"
                    min={f.min}
                    max={f.max}
                    required
                    value={String(value)}
                    onChange={(e) => update(e.target.value)}
                  />
                  {(f.min !== undefined || f.max !== undefined) && (
                    <small>
                      {[
                        f.min !== undefined && "Min " + f.min,
                        f.max !== undefined && "Max " + f.max,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  )}
                </>
              ) : (
                <textarea
                  rows={2}
                  autoComplete="off"
                  spellCheck={false}
                  value={String(value)}
                  onChange={(e) => update(e.target.value)}
                />
              )}
            </label>
          );
        })}
        <label className="toggle">
          <input
            type="checkbox"
            checked={compare}
            onChange={(e) => setCompare(e.target.checked)}
          />
          Compare with my expected output
        </label>
        {compare && (
          <label>
            Expected output
            <textarea
              rows={2}
              spellCheck={false}
              value={expected}
              onChange={(e) => setExpected(e.target.value)}
            />
          </label>
        )}
        <button
          className="button primary"
          onClick={() => execute(false)}
          disabled={compare && expected.length > maxText}
        >
          <Play size={16} /> Run function
        </button>
        {compare && expected.length > maxText && (
          <p role="alert">Expected output exceeds the text limit.</p>
        )}
      </fieldset>
      {busy && (
        <button
          className="button"
          onClick={() => {
            active.current?.abort();
            setBusy(false);
          }}
        >
          Stop
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {output !== undefined && (
        <div className="result">
          {compare && (
            <strong role="status">
              {output === expected ? "Exact match" : "Output differs"}
            </strong>
          )}
          <label htmlFor="function-result">Output</label>
          <textarea
            id="function-result"
            value={output}
            readOnly
            spellCheck={false}
          />
          <button
            className="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(output);
                setCopied(true);
              } catch {
                setError("Select the output and copy manually.");
              }
            }}
          >
            <Copy size={16} />
            {copied ? "Copied" : "Copy output"}
          </button>
        </div>
      )}
      <hr />
      <h3>Author examples</h3>
      <p>
        Run these separately. Your inputs stay in the form. A match only
        confirms this example.
      </p>
      {examples.map((example, i) => (
        <details className="sample" key={i}>
          <summary>{example.name}</summary>
          <pre>{JSON.stringify(example.values, null, 2)}</pre>
          <p>Expected output</p>
          <pre>{example.expected}</pre>
        </details>
      ))}
      <button className="button" disabled={busy} onClick={() => execute(true)}>
        <FlaskConical size={17} />
        Check examples
      </button>
      {report && (
        <div role="status" className="local-checks">
          <h3>Author examples on this device</h3>
          <strong>
            {report.checks.filter((c) => c.passed).length} of{" "}
            {report.checks.length} matched
          </strong>
          <p>
            These results apply only to this run. They don’t change the
            published checks.
          </p>
          {report.checks.map((c, i) => (
            <p key={i}>
              {c.name} · {c.passed ? "Match" : "Mismatch"}
            </p>
          ))}
          <details>
            <summary>Check details</summary>
            <pre>
              Manifest SHA-256{"\n"}
              {report.manifestSha256}
              {"\n"}Runner{"\n"}
              {report.runnerBuild}
            </pre>
          </details>
        </div>
      )}
    </div>
  );
}

function TaskProposal({ tool }: { tool: FunctionTool }) {
  const [title, setTitle] = useState("");
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const ready = title.trim() && first.trim() && second.trim();
  const proposal = {
    slug: tool.id,
    toolId: tool.id,
    title: title.trim(),
    summary: tool.description,
    steps: [first.trim(), second.trim()],
  };
  const page = ready ? prepareTaskPage(proposal, [tool]) : null;
  return (
    <details className="proposal">
      <summary>Draft a task page</summary>
      <p>
        Optional. Describe a real use for this function. Only use public
        details. Your form inputs and results are excluded.
      </p>
      <label>
        Task title
        <input
          maxLength={80}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Plan label sheets for an event"
        />
      </label>
      <label>
        What to enter
        <input
          maxLength={240}
          value={first}
          onChange={(e) => setFirst(e.target.value)}
        />
      </label>
      <label>
        How to use the result
        <input
          maxLength={240}
          value={second}
          onChange={(e) => setSecond(e.target.value)}
        />
      </label>
      {page && (
        <>
          <small>Proposed path · /{page.path} · Unpublished</small>
          <p>
            Check the description and steps, then include this JSON in your
            listing request for separate review.
          </p>
          <textarea
            aria-label="Task proposal JSON"
            readOnly
            value={JSON.stringify(proposal, null, 2)}
            onFocus={(e) => e.target.select()}
          />
        </>
      )}
    </details>
  );
}

export function FunctionActions({
  tool,
  home,
  listing,
  parent,
  edit,
}: Props & { home: URL; parent?: Listing; edit: (t: FunctionTool) => void }) {
  const initial = JSON.stringify(tool, null, 2);
  const [raw, setRaw] = useState(initial);
  const choices = tool.recipe.fields.filter((f) => f.type === "choice");
  const [fieldKey, setFieldKey] = useState(choices[0]?.key);
  const field = choices.find((f) => f.key === fieldKey);
  const [option, setOption] = useState("");
  const [replace, setReplace] = useState("");
  const [choiceError, setChoiceError] = useState("");
  const dirty = raw !== initial || option !== "";
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [share, setShare] = useState("");
  const [status, setStatus] = useState("");
  return (
    <>
      <hr />
      {listing && (
        <div className="contribution">
          <p>By {listing.credit}</p>
          {listing.remixOf && (
            <p>
              Remixed from{" "}
              <a href={"#/catalog/" + listing.remixOf.id}>
                {listing.remixOf.id}
              </a>
            </p>
          )}
          <details>
            <summary>Remix credit</summary>
            <p>
              Choose a new ID when editing. Include this parent ID and SHA-256
              with your listing request.
            </p>
            <code>
              {listing.id} · {listing.manifestSha256}
            </code>
          </details>
        </div>
      )}
      <h3 id="share-function" tabIndex={-1}>
        Share this function
      </h3>
      <p>
        {listing
          ? "Share the public page for this reviewed function."
          : "Anyone with the link can read the code, fields and examples. Check them for private information."}{" "}
        Your form entries and results stay out of it.
      </p>
      {dirty && (
        <p>
          Preview your edits to update the link. Run and Download still use the
          current preview.
        </p>
      )}
      <button
        className="button"
        disabled={dirty}
        onClick={async () => {
          const url = new URL(
            listing ? "tools/" + listing.id + "/" : createFunction(tool).hash,
            home,
          ).href;
          setShare(url);
          try {
            await navigator.clipboard.writeText(url);
            setStatus("Link copied");
          } catch {
            setStatus("Select the link and copy it manually.");
          }
        }}
      >
        <Copy size={16} />
        Copy function link
      </button>
      {share && !dirty && (
        <>
          <input
            className="recipe-link"
            aria-label="Function link"
            readOnly
            value={share}
            onFocus={(e) => e.target.select()}
          />
          <small role="status">{status}</small>
        </>
      )}
      {!listing && (
        <details className="function-source contribution">
          <summary>Request a public listing</summary>
          <p>
            Download the previewed package above. Submit it in a public GitHub
            pull request with your credit and synthetic examples. Maintainers
            review it before indexing.
          </p>
          {parent && (
            <p>
              Credit the original in your request. Use a new ID for a remix.
              <br />
              <code>
                {parent.id} · {parent.manifestSha256}
              </code>
            </p>
          )}
          {!dirty && <TaskProposal key={initial} tool={tool} />}
          <label className="toggle">
            <input
              type="checkbox"
              checked={consent}
              disabled={dirty}
              onChange={(e) => setConsent(e.target.checked)}
            />
            I want to share this package publicly under MIT. I checked the code
            and examples for private data.
          </label>
          {consent && !dirty && (
            <a
              className="button"
              rel="noreferrer"
              target="_blank"
              href="https://github.com/alijasin/couldya/blob/master/CONTRIBUTING.md"
            >
              View submission steps on GitHub
            </a>
          )}
          <small>
            Nothing is sent automatically. Your GitHub account and pull request
            will be public even if the request is declined.
          </small>
        </details>
      )}
      {field && (
        <details className="function-source" id="choice-editor">
          <summary>Edit choices</summary>
          {raw !== initial ? (
            <p>Preview or undo the package edits first.</p>
          ) : (
            <>
              <p>
                Options are visible to everyone with the new link. Use public
                values only. The code stays the same, so test the new option
                before sharing.
              </p>
              <form
                className="choice-editor"
                onSubmit={(e) => {
                  e.preventDefault();
                  try {
                    const next = editChoice(
                      tool,
                      field.key,
                      option,
                      replace || undefined,
                    );
                    edit(next.tool);
                  } catch (err) {
                    setChoiceError(message(err));
                  }
                }}
              >
                {choices.length > 1 && (
                  <label>
                    Choice field
                    <select
                      value={field.key}
                      onChange={(e) => {
                        setFieldKey(e.target.value);
                        setReplace("");
                        setChoiceError("");
                      }}
                    >
                      {choices.map((f) => (
                        <option key={f.key} value={f.key}>
                          {f.label} ({f.key})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <strong>{field.label}</strong>
                <span>Current options · {field.options.join(" · ")}</span>
                <label>
                  Change
                  <select
                    value={replace}
                    onChange={(e) => {
                      setReplace(e.target.value);
                      setChoiceError("");
                    }}
                  >
                    <option value="">Add an option</option>
                    {field.options.map((o) => (
                      <option key={o} value={o}>
                        Replace {o}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  New option
                  <input
                    className="limit"
                    type="text"
                    autoComplete="off"
                    value={option}
                    onChange={(e) => {
                      setOption(e.target.value);
                      setChoiceError("");
                      setConsent(false);
                    }}
                  />
                </label>
                <small>
                  Previewing clears form entries and results. The original link
                  stays unchanged.
                </small>
                {choiceError && <p role="alert">{choiceError}</p>}
                <button className="button primary" type="submit">
                  Preview choice
                </button>
                {option && (
                  <button
                    className="back"
                    type="button"
                    onClick={() => {
                      setOption("");
                      setReplace("");
                      setChoiceError("");
                    }}
                  >
                    Discard choice
                  </button>
                )}
              </form>
            </>
          )}
        </details>
      )}
      <details className="function-source" id="function-source">
        <summary>Edit package</summary>
        <p>
          Edit the JSON or paste a function package. Previewing starts a new
          draft and clears form inputs.
        </p>
        {option && <p>Preview or discard the choice before editing JSON.</p>}
        <label htmlFor="function-json">Package JSON</label>
        <textarea
          id="function-json"
          readOnly={!!option}
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            setConsent(false);
            setError("");
          }}
          spellCheck={false}
        />
        {error && <p role="alert">{error}</p>}
        <button
          className="button"
          disabled={!!option}
          onClick={(e) => {
            try {
              const next = parsePackage(raw);
              if (!isFunction(next))
                throw Error("Expected a function package.");
              e.currentTarget.closest("details")!.open = false;
              edit(next);
            } catch (e) {
              setError(message(e));
            }
          }}
        >
          Preview changes
        </button>
      </details>
    </>
  );
}
