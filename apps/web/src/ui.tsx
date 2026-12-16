import { useId, useState, type ReactNode } from "react";
import {
  Image,
  Type,
  Upload,
  Download,
  ArrowRight,
  Camera,
  Plane,
  ChevronDown,
  CodeXml,
} from "lucide-react";
import type { Tool } from "@couldya/sdk";
import box from "./box.svg";
export function PrivacyBadge({ image }: { image: boolean }) {
  return (
    <details className="offline">
      <summary>
        <Plane size={17} />
        Works in airplane mode
        <ChevronDown size={16} />
      </summary>
      <p>
        After this page loads, you can disconnect. OnlyFuncs processes{" "}
        {image ? "the picture you choose" : "your text"} on this device without
        uploading it. Reloading the page needs a connection.
      </p>
      {image && (
        <p>
          Your camera may save a photo. Your phone’s automatic backups can still
          sync photos and downloads.
        </p>
      )}
    </details>
  );
}
export function Badge({ tool }: { tool: Tool }) {
  if (tool.recipe.kind === "script" || tool.recipe.kind === "function")
    return (
      <span className="badge script">
        <CodeXml />
      </span>
    );
  return tool.recipe.kind === "image" ? (
    <span className="badge photo">
      <Image />
    </span>
  ) : (
    <span className="badge">
      <Type />
    </span>
  );
}
export function FileZone({
  accept,
  onPick,
  children,
  title,
  button = "Choose package",
  large = false,
  camera = false,
}: {
  accept: string;
  onPick: (file: File) => void;
  children: ReactNode;
  title: string;
  button?: string;
  large?: boolean;
  camera?: boolean;
}) {
  const id = useId();
  const [drag, setDrag] = useState(false);
  return (
    <div
      className={"zone " + (large ? "large " : "") + (drag ? "drag" : "")}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        const f = e.dataTransfer.files[0];
        if (f) onPick(f);
      }}
    >
      {large ? <img src={box} alt="" /> : <Upload size={30} />}
      <h2>{title}</h2>
      <div className="hint">{children}</div>
      <input
        id={id}
        type="file"
        className="pick"
        accept={accept}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = "";
        }}
      />
      <label className="button primary" htmlFor={id}>
        <Upload size={18} />
        {button}
      </label>
      {camera && navigator.maxTouchPoints > 0 && (
        <>
          <input
            id={id + "-camera"}
            className="pick"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              const photo = e.target.files?.[0];
              if (photo) onPick(photo);
              e.target.value = "";
            }}
          />
          <label className="button camera" htmlFor={id + "-camera"}>
            <Camera size={18} />
            Take photo
          </label>
        </>
      )}
    </div>
  );
}
export function message(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong.";
}
export function PackageLink({ tool }: { tool: Tool }) {
  return (
    <a
      className="button"
      download={tool.id + ".couldya.json"}
      href={
        "data:application/json;charset=utf-8," +
        encodeURIComponent(JSON.stringify(tool))
      }
    >
      <Download size={17} />
      Download package
    </a>
  );
}
export function Examples({
  tools,
  open,
}: {
  tools: Tool[];
  open: (t: Tool) => void;
}) {
  return (
    <div className="examples">
      {tools.map((tool) => (
        <div key={tool.id} className="example">
          <button className="row" onClick={() => open(tool)}>
            <Badge tool={tool} />
            <span>
              <strong>{tool.name}</strong>
              <small>
                {tool.recipe.kind === "image"
                  ? "PNG, JPEG, WebP"
                  : "Trim & deduplicate lines"}
              </small>
            </span>
            <ArrowRight size={17} />
          </button>
          <a
            className="icon"
            title={"Download " + tool.name}
            aria-label={"Download " + tool.name}
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(tool, null, 2))
            }
            download={tool.id + ".couldya.json"}
          >
            <Download size={17} />
          </a>
        </div>
      ))}
    </div>
  );
}
