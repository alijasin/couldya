import { useRef } from "react";
import { BookOpen, X, CircleCheck } from "lucide-react";
import { steps, type Tool } from "@couldya/sdk";
import { PackageLink } from "./ui";
export function Guide({ examples }: { examples: Tool[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button className="button" onClick={() => ref.current?.showModal()}>
        <BookOpen size={17} />
        Package guide
      </button>
      <dialog ref={ref} aria-label="Package guide">
        <div className="line">
          <h2>Package guide</h2>
          <button
            className="icon"
            aria-label="Close guide"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
        </div>
        <p>
          Save a UTF-8 JSON file ending in <code>.couldya.json</code> (16 KB
          max). Start with an example and give it a unique lowercase ID.
        </p>
        <pre>{JSON.stringify(examples[1], null, 2)}</pre>
        <p>
          <b>Text</b> runs up to ten steps in order, one line at a time. Choose
          from {steps.join(", ")}. Sorting uses Unicode code units.
        </p>
        <p>
          <b>Image</b> takes a list of output formats and a default quality from
          1 to 100. Add <code>maxOutputKB</code> (1–20,000) to set a file size
          limit. JPEG and WebP can lower quality to fit. Set <code>resize</code>{" "}
          to choose a width, height and mode. Use the image recipe editor to
          download a complete example.
        </p>
        <pre>{JSON.stringify(examples[0].recipe, null, 2)}</pre>
        <p>
          <b>Script</b> accepts a JavaScript function body that reads{" "}
          <code>text</code> and returns a string. It runs in QuickJS without
          browser APIs or imports.
        </p>
        <pre>
          {JSON.stringify(
            { kind: "script", source: "return text.slice(0, 100);" },
            null,
            2,
          )}
        </pre>
        <p>
          <b>Function</b> declares up to twelve text, number, choice or checkbox
          fields. Its isolated JavaScript reads <code>values</code> and returns
          plain text. Include one to five synthetic examples. Open Build a
          function to edit a complete package.
        </p>
        <p>
          Keep permissions empty. Extra permissions and unknown fields are
          rejected.
        </p>
        <p>
          Publishing saves a copy in this browser. Download the package to share
          it or back it up. Shared catalog entries require repository review.
        </p>
        <PackageLink tool={examples[1]} />
      </dialog>
    </>
  );
}
export function Checks({ tool }: { tool: Tool }) {
  return (
    <>
      <h3>Package checks</h3>
      {[
        "Valid manifest · v" + tool.version,
        tool.recipe.kind === "script"
          ? "Isolated text script"
          : "Supported " + tool.recipe.kind + " recipe",
        "No extra permissions",
        "No network access",
      ].map((label) => (
        <div key={label} className="check">
          <CircleCheck size={18} />
          {label}
        </div>
      ))}
    </>
  );
}
