import { useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, Copy, Play } from "lucide-react";
import {
  imageRecipe,
  parseImageRecipe,
  prepareCropPreview,
  sampleImage,
  type createCatalog,
  type Tool,
  type TaskPage,
  type Resize,
} from "@couldya/sdk";
import { ImagePicker, Result, Sample, useExecution } from "./Runner";
import { PackageLink, PrivacyBadge } from "./ui";
import examples from "@couldya/registry/examples";
import { Scorecard } from "./Scorecard";
import { TaskGuide } from "./TaskGuide";
import { Checks } from "./Guide";

type Recipe = ReturnType<typeof imageRecipe>;
type Props = {
  task?: TaskPage;
  converter?: { tool: Tool; catalog: ReturnType<typeof createCatalog> };
  home: URL;
  syncRecipe: (hash: string, push: boolean) => void;
};
type Mode = "original" | Resize["mode"];
const modes = {
  original: "Keep original dimensions",
  fit: "Fit inside a box",
  pad: "Exact size · White padding",
  crop: "Exact size · Crop",
};
const hints = {
  original: "",
  fit: "Shrink to fit both limits. Smaller images stay at their original size.",
  pad: "Keep the entire picture. White margins fill the frame.",
  crop: "Fill the frame without stretching. Adjust which part of the picture to keep.",
};

export function ImageStudio({ page, ...props }: Props & { page: string }) {
  let initial: Recipe | undefined;
  const base = props.converter?.tool.recipe;
  if (base?.kind === "image") {
    initial = imageRecipe(base.formats[0]);
  } else if (page !== "#/image") {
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
  return <Editor {...props} initial={initial} />;
}

function Editor({
  home,
  initial,
  syncRecipe,
  task,
  converter,
}: Props & { initial?: Recipe }) {
  const resize = initial?.resize;
  const [mode, setMode] = useState<Mode>(resize?.mode ?? "original");
  const [width, setWidth] = useState(String(resize?.width ?? ""));
  const [height, setHeight] = useState(String(resize?.height ?? ""));
  function changeMode(next: Mode) {
    setMode(next);
    if (next === "original") {
      setWidth("");
      setHeight("");
    }
  }
  function changeDimensions(w: string, h: string) {
    setWidth(w);
    setHeight(h);
    if (!w && !h) setMode("original");
    else if (mode === "original") setMode("pad");
  }
  const [x, setX] = useState(resize?.mode === "crop" ? resize.x : 50);
  const [y, setY] = useState(resize?.mode === "crop" ? resize.y : 50);
  const [quality, setQuality] = useState(initial?.quality);
  const [limit, setLimit] = useState(
    initial ? String(initial.limitKB ?? "") : "200",
  );
  const [format, setFormat] = useState<Recipe["format"]>(
    initial?.format ?? "jpeg",
  );
  const [file, setFile] = useState<File>();
  const limited = limit !== "";
  const { busy, setBusy, result, error, setError, clear, execute } =
    useExecution();
  let recipe: Recipe | undefined;
  const badSize =
    limited && (!/^[1-9]\d{0,4}$/.test(limit) || Number(limit) > 20000);
  const incomplete = mode !== "original" && (!width || !height);
  const badDimensions =
    mode !== "original" &&
    ([width, height].some(
      (v) => v !== "" && (!/^[1-9]\d{0,4}$/.test(v) || Number(v) > 16384),
    ) ||
      Number(width) * Number(height) > 25_000_000);
  const dimensions = { width: Number(width), height: Number(height) };
  if (!badSize && !badDimensions && !incomplete) {
    recipe = imageRecipe(format, limited ? Number(limit) : undefined, {
      quality: format === "png" ? undefined : quality,
      resize:
        mode === "original"
          ? undefined
          : mode === "crop"
            ? { ...dimensions, mode, x, y }
            : { ...dimensions, mode },
    });
  }
  // Format and quality alone are runtime inputs to the catalog converter.
  // A size rule creates its own manifest and cannot inherit the original checks.
  const baseTool =
    !limited && mode === "original" ? converter?.tool : undefined;
  const example = examples["image-converter"];
  async function loadSample() {
    clear();
    setBusy(true);
    try {
      setFile(await sampleImage());
      setFormat(example.format as Recipe["format"]);
    } catch {
      setError("Could not create the sample image.");
    } finally {
      setBusy(false);
    }
  }
  // Give a remix one history entry. Later edits update it in place.
  const changed = useRef(false);
  const hash = recipe?.hash ?? "#/image";
  const activeTask =
    !changed.current && task?.route === hash ? task : undefined;
  useLayoutEffect(() => {
    if (initial && !changed.current && hash === initial.hash) return;
    if (task) document.title = "Image recipe · OnlyFuncs";
    syncRecipe(hash, !!initial && !changed.current);
    changed.current = true;
  }, [hash, initial?.hash, syncRecipe, task]);
  return (
    <main className="wrap studio">
      <a className="back" href={converter ? "#/catalog" : "#/"}>
        <ArrowLeft size={16} /> {converter ? "Back to catalog" : "Home"}
      </a>
      <div className="head">
        <div>
          <h1>{activeTask?.title ?? "Image converter"}</h1>
          <p>
            {activeTask
              ? activeTask.summary
              : initial && !converter
                ? "Change any setting to make your own version."
                : "Resize and compress on this device."}
          </p>
        </div>
      </div>
      <div className="grid">
        <section className="panel runner image-editor">
          <PrivacyBadge image />
          <fieldset disabled={busy} onChange={clear}>
            <div className="settings">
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
                  <option value="png">PNG</option>
                </select>
              </label>
              <label>
                Max size (KB)
                <input
                  className="limit"
                  type="text"
                  inputMode="numeric"
                  placeholder="No limit"
                  value={limit}
                  aria-invalid={badSize}
                  aria-describedby="size-hint"
                  onChange={(e) => setLimit(e.target.value)}
                />
              </label>
            </div>
            <small id="size-hint">
              {badSize ? (
                <span role="alert">
                  Enter a whole number from 1 to 20,000 KB.
                </span>
              ) : !limited ? (
                "Leave blank for no limit. 1 KB = 1,000 bytes."
              ) : format === "png" ? (
                "PNG is lossless. Reduce the dimensions if it’s too large."
              ) : (
                "Quality drops only as needed. Clear the size for no limit."
              )}
            </small>
            <div className="settings">
              <label>
                Width (px)
                <input
                  className="limit"
                  inputMode="numeric"
                  placeholder={mode === "original" ? "Original" : "Width"}
                  value={width}
                  aria-invalid={badDimensions}
                  aria-describedby="dimension-hint"
                  onChange={(e) => changeDimensions(e.target.value, height)}
                />
              </label>
              <label>
                Height (px)
                <input
                  className="limit"
                  inputMode="numeric"
                  placeholder={mode === "original" ? "Original" : "Height"}
                  value={height}
                  aria-invalid={badDimensions}
                  aria-describedby="dimension-hint"
                  onChange={(e) => changeDimensions(width, e.target.value)}
                />
              </label>
            </div>
            <label>
              Dimensions
              <select
                value={mode}
                onChange={(e) => changeMode(e.target.value as Mode)}
              >
                {Object.entries(modes).map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <small id="dimension-hint" hidden={mode === "original"}>
              {badDimensions ? (
                <span role="alert">
                  Enter both dimensions in whole pixels, 1 to 16,384 each and up
                  to 25 megapixels total.
                </span>
              ) : incomplete ? (
                "Enter both width and height to resize."
              ) : (
                hints[mode]
              )}
            </small>
            {mode === "crop" && (
              <div className="settings">
                <label>
                  Left to right · {x}%
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={x}
                    onChange={(e) => setX(Number(e.target.value))}
                  />
                </label>
                <label>
                  Top to bottom · {y}%
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={y}
                    onChange={(e) => setY(Number(e.target.value))}
                  />
                </label>
              </div>
            )}
            {file && recipe?.resize?.mode === "crop" && (
              <CropPreview file={file} crop={recipe.resize} format={format} />
            )}
            <ImagePicker
              file={file}
              onChange={(next) => {
                clear();
                setFile(next);
              }}
            />
            {format !== "png" && (
              <>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={quality !== undefined}
                    onChange={(e) =>
                      setQuality(e.target.checked ? 90 : undefined)
                    }
                  />
                  {limited ? "Set maximum quality" : "Set quality"}
                </label>
                {quality !== undefined && (
                  <label>
                    Quality · {quality}%
                    <input
                      type="range"
                      min="1"
                      max="100"
                      value={quality}
                      onChange={(e) => setQuality(Number(e.target.value))}
                    />
                  </label>
                )}
              </>
            )}
            {baseTool && (
              <Sample example={example} load={file ? undefined : loadSample} />
            )}
            <small>
              Still images only.{" "}
              {format === "jpeg" && "JPEG puts transparent areas on white. "}
              Source EXIF and GPS tags aren’t copied. Check the picture itself
              before sharing.
            </small>
            <button
              className="button primary"
              disabled={!recipe || !file}
              onClick={() =>
                recipe &&
                file &&
                execute(baseTool ?? recipe.tool, {
                  file,
                  format,
                  quality: recipe.quality,
                })
              }
            >
              <Play size={16} />
              {busy ? "Working…" : limited ? "Compress image" : "Convert image"}
            </button>
          </fieldset>
          {error && <p role="alert">{error}</p>}
          {result instanceof Blob && file && recipe && (
            <div role="status">
              {limited && <p>Within {limit} KB</p>}
              <Result blob={result} name={file.name} />
            </div>
          )}
        </section>
        <aside>
          {activeTask && <TaskGuide task={activeTask} home={home} />}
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
              <p>Check your settings to share.</p>
            )}
            <hr />
            <h3>{activeTask ? "Settings link" : "Unlisted"}</h3>
            <small>
              Sharing a link doesn’t add a recipe to the catalog. Public
              listings require separate review.
            </small>
          </section>
          {converter && recipe && (
            <section className="panel details">
              <Checks tool={baseTool ?? recipe.tool} />
              <Scorecard
                catalog={converter.catalog}
                tool={baseTool ?? recipe.tool}
              />
              {baseTool && (
                <p>
                  These checks cover the original catalog converter. Shared
                  settings create a separate package.
                </p>
              )}
            </section>
          )}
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

function CropPreview({
  file,
  crop,
  format,
}: {
  file: File;
  crop: Extract<Resize, { mode: "crop" }>;
  format: Recipe["format"];
}) {
  type Preview = Awaited<ReturnType<typeof prepareCropPreview>>;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState<{ file: File; preview?: Preview }>();
  useLayoutEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let active: Preview | undefined;
    prepareCropPreview(file, { signal }).then(
      (preview) => {
        if (signal.aborted) return preview.close();
        active = preview;
        setReady({ file, preview });
      },
      () => {
        if (!signal.aborted) setReady({ file });
      },
    );
    return () => {
      controller.abort();
      active?.close();
    };
  }, [file]);
  const preview = ready?.file === file ? ready.preview : undefined;
  useLayoutEffect(() => {
    if (preview && canvas.current) {
      try {
        preview.draw(canvas.current, crop, format);
      } catch {
        setReady({ file });
      }
    }
  }, [preview, crop, format, file]);
  if (!preview)
    return (
      <small role="status">
        {ready?.file === file
          ? "Crop preview unavailable. Check the image or try converting it."
          : "Preparing crop preview…"}
      </small>
    );
  return (
    <figure className="crop-preview">
      <canvas ref={canvas} role="img" aria-label="Crop preview" />
      <figcaption>
        Crop preview · {crop.width} × {crop.height} px target. Convert to check
        file size.
      </figcaption>
    </figure>
  );
}
