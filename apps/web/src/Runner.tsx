import { useEffect, useRef, useState } from "react";
import { Download, Play, X, Copy } from "lucide-react";
import {
  maxText,
  getDiagnostic,
  run,
  type Input,
  type Tool,
  type Format,
} from "@couldya/sdk";
import { FileZone, message, PrivacyBadge } from "./ui";
import examples from "@couldya/registry/examples";

export function Result({ blob, name }: { blob: Blob; name: string }) {
  const [url, setUrl] = useState("");
  const [dimensions, setDimensions] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return (
    <div className="result">
      {url && (
        <img
          src={url}
          alt="Converted preview"
          onLoad={({ currentTarget: img }) =>
            setDimensions(img.naturalWidth + " × " + img.naturalHeight + " px")
          }
        />
      )}
      {dimensions && (
        <small className="measure">
          {dimensions} · {blob.size.toLocaleString()} bytes
        </small>
      )}
      <a
        download={name.replace(/\.[^.]*$/, "") + "." + blob.type.split("/")[1]}
        className="button primary"
        href={url}
      >
        <Download size={17} />
        Download {blob.type.split("/")[1].toUpperCase()} ·{" "}
        {Math.ceil(blob.size / 1000)} KB
      </a>
    </div>
  );
}

export function ImagePicker({
  file,
  onChange,
}: {
  file?: File;
  onChange: (file?: File) => void;
}) {
  return file ? (
    <div className="selected">
      <strong>{file.name}</strong>
      <button
        className="icon"
        aria-label="Remove image"
        onClick={() => {
          onChange(undefined);
        }}
      >
        <X size={18} />
      </button>
    </div>
  ) : (
    <FileZone
      camera
      title="Drop an image here"
      button="Choose image"
      accept="image/png,image/jpeg,image/webp"
      onPick={onChange}
    >
      PNG, JPEG or WebP · Up to 20 MB
    </FileZone>
  );
}

export function useExecution() {
  const [result, setResult] = useState<Blob | string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  function clear() {
    setResult(undefined);
    setError("");
    setCopied(false);
  }
  async function execute(tool: Tool, input: Input) {
    clear();
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    try {
      const output = await run(tool, input, { signal: controller.signal });
      if (!controller.signal.aborted) {
        const diagnostic =
          typeof output === "string" &&
          "text" in input &&
          getDiagnostic(tool, output, input.text);
        if (diagnostic) setError(diagnostic);
        else setResult(output);
      }
    } catch (error) {
      if (!controller.signal.aborted) setError(message(error));
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return {
    result,
    error,
    setError,
    busy,
    setBusy,
    copied,
    setCopied,
    clear,
    execute,
  };
}

export function Sample({
  example,
  load,
}: {
  example: (typeof examples)[keyof typeof examples];
  load?: () => void | Promise<void>;
}) {
  return (
    <details className="sample">
      <summary>Try an example</summary>
      <p>Input</p>
      <pre>
        {"values" in example
          ? JSON.stringify(example.values, null, 2)
          : "text" in example
            ? example.text
            : example.input}
      </pre>
      <p>Expected output</p>
      <pre>{example.expected}</pre>
      {load && (
        <button
          className="button"
          onClick={async (event) => {
            const details = event.currentTarget.closest("details");
            await load();
            if (details) {
              details.open = false;
              details.querySelector("summary")?.focus();
            }
          }}
        >
          Load example
        </button>
      )}
    </details>
  );
}

export function Runner({ tool, shared }: { tool: Tool; shared: boolean }) {
  const r = tool.recipe;
  const example =
    shared && Object.hasOwn(examples, tool.id)
      ? examples[tool.id as keyof typeof examples]
      : undefined;
  const [file, setFile] = useState<File>();
  const [format, setFormat] = useState<Format>(
    r.kind === "image" ? r.formats[0] : "png",
  );
  const [quality, setQuality] = useState(r.kind === "image" ? r.quality : 90);
  const [text, setText] = useState("");
  const [editRejected, setEditRejected] = useState(false);
  function updateText(value: string) {
    // Native maxLength can silently turn a paste into a different valid input.
    setEditRejected(value.length > maxText);
    if (value.length <= maxText) setText(value);
  }
  const { result, error, setError, busy, copied, setCopied, clear, execute } =
    useExecution();
  return (
    <div className="runner">
      <PrivacyBadge image={r.kind === "image"} />
      {r.kind === "script" && (
        <details className="source">
          <summary>View utility code</summary>
          <p>
            Runs in an isolated interpreter when you press Run. Check results
            before using them.
          </p>
          <pre>{r.source}</pre>
        </details>
      )}
      <fieldset disabled={busy} onChange={clear}>
        {example && "text" in example && (
          <Sample
            example={example}
            load={
              text
                ? undefined
                : () => {
                    clear();
                    updateText(example.text);
                  }
            }
          />
        )}
        {r.kind === "image" ? (
          <>
            <ImagePicker
              file={file}
              onChange={(f) => {
                clear();
                setFile(f);
              }}
            />
            <div className="settings">
              <label>
                Convert to
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as Format)}
                >
                  {r.formats.map((f) => (
                    <option key={f} value={f}>
                      {f.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
              {format !== "png" && (
                <label>
                  {r.maxOutputKB ? "Max quality" : "Quality"} · {quality}%
                  <input
                    type="range"
                    min="1"
                    max="100"
                    value={quality}
                    onChange={(e) => setQuality(+e.target.value)}
                  />
                </label>
              )}
            </div>
            {(r.maxOutputKB || r.resize) && (
              <strong>
                {r.maxOutputKB && "Up to " + r.maxOutputKB + " KB · "}
                {r.resize
                  ? r.resize.width +
                    " × " +
                    r.resize.height +
                    " px · " +
                    r.resize.mode
                  : "Original dimensions"}
              </strong>
            )}
            <small>
              Still images only. JPEG uses a white background. Metadata may be
              removed.
            </small>
            <button
              className="button primary"
              disabled={!file}
              onClick={() => file && execute(tool, { file, quality, format })}
            >
              <Play size={16} />
              {busy ? "Working…" : "Convert image"}
            </button>
          </>
        ) : (
          <>
            <label>
              Input text
              <textarea
                placeholder="Paste your text here…"
                spellCheck={false}
                value={text}
                onChange={(e) => updateText(e.target.value)}
              />
            </label>
            <small>
              {r.kind === "text" ? r.steps.join(" → ") : "Isolated script"} ·{" "}
              {text.length.toLocaleString()} / {maxText.toLocaleString()}{" "}
              characters
            </small>
            {editRejected && (
              <p role="alert">
                Too much text. Your input is unchanged. Try a shorter edit. Some
                characters count twice toward the {maxText.toLocaleString()}{" "}
                limit.
              </p>
            )}
            <button
              className="button primary"
              disabled={!text || editRejected}
              onClick={() => execute(tool, { text })}
            >
              <Play size={16} />
              {busy ? "Working…" : "Run utility"}
            </button>
          </>
        )}
      </fieldset>
      {error && <p role="alert">{error}</p>}
      {result instanceof Blob && file && (
        <Result blob={result} name={file.name} />
      )}
      {typeof result === "string" && (
        <div className="result">
          <label>
            Output
            <textarea value={result} spellCheck={false} readOnly />
          </label>
          <button
            className="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(result);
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
    </div>
  );
}
