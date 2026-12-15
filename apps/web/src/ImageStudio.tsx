import { useState } from "react";
import { ArrowLeft, Copy, Pencil, Play } from "lucide-react";
import { imageRecipe, parseImageRecipe } from "@couldya/sdk";
import { ImagePicker, Result, useExecution } from "./Runner";
import { PackageLink, PrivacyBadge } from "./ui";

type Recipe = ReturnType<typeof imageRecipe>;

export function ImageStudio({ page, home }: { page: string; home: URL }) {
  let initial: Recipe | undefined;
  const shared = page !== "#/image";
  if (shared) {
    try {
      initial = parseImageRecipe(page);
    } catch {
      return (
        <main className="wrap">
          <p role="alert">This image recipe link is invalid or unsupported.</p>
          <a className="button" href="#/image">
            Create an image recipe
          </a>
        </main>
      );
    }
  }
  return <Editor home={home} initial={initial} />;
}

function Editor({ home, initial }: { home: URL; initial?: Recipe }) {
  const [editing, setEditing] = useState(!initial);
  const [limit, setLimit] = useState(String(initial?.limitKB ?? 200));
  const [format, setFormat] = useState<Recipe["format"]>(
    initial?.format ?? "jpeg",
  );
  const [file, setFile] = useState<File>();
  const { busy, result, error, clear, execute } = useExecution();
  let recipe: Recipe | undefined;
  if (/^[1-9]\d{0,4}$/.test(limit) && Number(limit) <= 20000)
    recipe = imageRecipe(format, Number(limit));
  return (
    <main className="wrap">
      <a className="back" href="#/">
        <ArrowLeft size={16} /> Publisher
      </a>
      <div className="head">
        <div>
          <h1>
            {editing
              ? initial
                ? "Remix image recipe"
                : "Create an image recipe"
              : initial?.tool.name}
          </h1>
          <p>
            Keep the original dimensions. Adjust quality to fit the file size.
          </p>
        </div>
      </div>
      <div className="grid">
        <section className="panel runner">
          <PrivacyBadge image />
          <fieldset disabled={busy} onChange={clear}>
            {editing ? (
              <>
                <div className="settings">
                  <label>
                    Maximum size (KB)
                    <input
                      className="limit"
                      type="text"
                      inputMode="numeric"
                      value={limit}
                      aria-invalid={!recipe}
                      aria-describedby="size-hint"
                      onChange={(e) => setLimit(e.target.value)}
                    />
                  </label>
                  <label>
                    Output format
                    <select
                      value={format}
                      onChange={(e) =>
                        setFormat(e.target.value as Recipe["format"])
                      }
                    >
                      <option value="jpeg">JPEG</option>
                      <option value="webp">WebP</option>
                    </select>
                  </label>
                </div>
                <small id="size-hint">
                  1 KB = 1,000 bytes. Images are never cropped or resized.
                </small>
                {!recipe && (
                  <p role="alert">Enter a whole number from 1 to 20,000 KB.</p>
                )}
              </>
            ) : (
              <button className="button" onClick={() => setEditing(true)}>
                <Pencil size={16} /> Remix recipe
              </button>
            )}
            <ImagePicker
              file={file}
              onChange={(next) => {
                clear();
                setFile(next);
              }}
            />
            <small>
              Still images only.{" "}
              {format === "jpeg" && "JPEG puts transparent areas on white. "}
              Metadata may be removed.
            </small>
            <button
              className="button primary"
              disabled={!recipe || !file}
              onClick={() => recipe && file && execute(recipe.tool, { file })}
            >
              <Play size={16} />
              {busy ? "Compressing…" : "Compress image"}
            </button>
          </fieldset>
          {error && <p role="alert">{error}</p>}
          {result instanceof Blob && file && recipe && (
            <>
              <p role="status">
                {result.size.toLocaleString()} bytes · Within {limit} KB
              </p>
              <Result blob={result} name={file.name} />
            </>
          )}
        </section>
        <aside>
          <section className="panel details">
            <h2>Share this recipe</h2>
            <p>
              Anyone with the link can use or remix these settings. Your image
              and filename stay out of the link.
            </p>
            {recipe ? (
              <Share
                key={recipe.hash}
                recipe={recipe}
                url={new URL(recipe.hash, home).href}
              />
            ) : (
              <p>Choose a valid size to share.</p>
            )}
            <hr />
            <h3>Unlisted</h3>
            <small>
              Sharing a link doesn’t add a recipe to the catalog. Public
              listings require separate review.
            </small>
          </section>
        </aside>
      </div>
    </main>
  );
}

function Share({ recipe, url }: { recipe: Recipe; url: string }) {
  const [status, setStatus] = useState("");
  return (
    <>
      <input
        className="recipe-link"
        aria-label="Recipe link"
        readOnly
        value={url}
        onFocus={(event) => event.target.select()}
      />
      <button
        className="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setStatus("Link copied");
          } catch {
            setStatus("Select the link above and copy it manually.");
          }
        }}
      >
        <Copy size={16} /> Copy recipe link
      </button>
      <small role="status">{status}</small>
      <PackageLink tool={recipe.tool} />
    </>
  );
}
