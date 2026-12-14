import { useEffect, useRef, useState } from "react";
import { Download, Play, X, Copy } from "lucide-react";
import { maxText } from "./job";
import RunWorker from "./run.worker?worker&inline";
import ScriptWorker from "./script.worker?worker&inline";
import { type Job, type Tool, type Format } from "./package";
import { FileZone, message, PrivacyBadge } from "./ui";
function Result({ blob, name }: { blob: Blob; name: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return (
    <div className="result">
      {url && <img src={url} alt="Converted preview" />}
      <a
        download={name.replace(/\.[^.]*$/, "") + "." + blob.type.split("/")[1]}
        className="button primary"
        href={url}
      >
        <Download size={17} />
        Download {blob.type.split("/")[1].toUpperCase()} ·{" "}
        {Math.ceil(blob.size / 1024)} KB
      </a>
    </div>
  );
}
export function Runner({ tool }: { tool: Tool }) {
  const r = tool.recipe;
  const [file, setFile] = useState<File>();
  const [format, setFormat] = useState<Format>(
    r.kind === "image" ? r.formats[0] : "png",
  );
  const [quality, setQuality] = useState(r.kind === "image" ? r.quality : 90);
  const [text, setText] = useState("");
  const [result, setResult] = useState<Blob | string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const cleanup = useRef(() => {});
  useEffect(() => () => cleanup.current(), []);
  function clear() {
    setResult(undefined);
    setError("");
    setCopied(false);
  }
  function run(job: Job) {
    clear();
    try {
      const worker =
        job.kind === "script" ? new ScriptWorker() : new RunWorker();
      let done = false;
      const finish = (msg = "") => {
        if (done) return;
        cleanup.current();
        setBusy(false);
        setError(msg);
      };
      const limit = setTimeout(
        () => finish("Time limit reached. Try a smaller input."),
        job.kind === "script" ? 5000 : 20000,
      );
      cleanup.current = () => {
        done = true;
        clearTimeout(limit);
        worker.terminate();
      };
      worker.onmessage = ({ data }) => {
        if (done) return;
        finish(data.error);
        setResult(data.result);
      };
      worker.onerror = () =>
        finish("Unable to run the utility in this browser.");
      worker.postMessage(job);
      setBusy(true);
    } catch (e) {
      cleanup.current();
      setError(message(e));
    }
  }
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
        {r.kind === "image" ? (
          <>
            {file ? (
              <div className="selected">
                <strong>{file.name}</strong>
                <button
                  className="icon"
                  aria-label="Remove image"
                  onClick={() => {
                    setFile(undefined);
                    clear();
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
                onPick={(f) => {
                  clear();
                  setFile(f);
                }}
              >
                PNG, JPEG or WebP · Up to 20 MB
              </FileZone>
            )}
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
                  Quality · {quality}%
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
            <small>
              Still images only. JPEG uses a white background. Metadata may be
              removed.
            </small>
            <button
              className="button primary"
              disabled={!file}
              onClick={() =>
                file && run({ kind: "image", file, quality, format })
              }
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
                onChange={(e) => setText(e.target.value)}
                maxLength={maxText}
              />
            </label>
            <small>
              {r.kind === "text" ? r.steps.join(" → ") : "Isolated script"} ·{" "}
              {text.length.toLocaleString()} / 200,000 characters
            </small>
            <button
              className="button primary"
              disabled={!text}
              onClick={() => run({ ...r, text })}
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
