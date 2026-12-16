import {
  imageOptions,
  type Format,
  type Resize,
  validateTool,
  validateValues,
  maxText,
  maxImage,
  type Tool,
  type Job,
  type Input,
} from "@couldya/protocol";
import { imageLayout } from "./geometry";
import RunWorker from "./run.worker?worker&inline";
import ScriptWorker from "./script.worker?worker&inline";

function prepare(tool: Tool, input: Input): Job {
  const recipe = validateTool(tool).recipe;
  if (recipe.kind === "function") {
    if (!("values" in input)) throw Error("Expected form values.");
    return {
      kind: "function",
      source: recipe.source,
      values: validateValues(recipe.fields, input.values),
    };
  }
  if (recipe.kind === "image") {
    if (!("file" in input) || !(input.file instanceof File))
      throw Error("Expected an image File.");
    if (input.file.size > maxImage) throw Error("Choose an image up to 20 MB.");
    const format = input.format ?? recipe.formats[0],
      quality = input.quality ?? recipe.quality;
    if (!recipe.formats.includes(format))
      throw Error("Unsupported output format.");
    if (!Number.isInteger(quality) || quality < 1 || quality > 100)
      throw Error("Quality must be 1–100.");
    return {
      kind: "image",
      file: input.file,
      format,
      quality,
      maxOutputKB: recipe.maxOutputKB,
      resize: recipe.resize,
    };
  }
  if (
    !("text" in input) ||
    typeof input.text !== "string" ||
    input.text.length > maxText
  )
    throw Error("Expected up to 200,000 characters of text.");
  return { ...recipe, text: input.text };
}

export async function run(
  tool: Tool,
  input: Input,
  { signal }: { signal?: AbortSignal } = {},
): Promise<string | Blob> {
  signal?.throwIfAborted();
  const job = prepare(tool, input);
  return dispatch<string | Blob>(job, signal);
}

export async function prepareCropPreview(
  file: File,
  { signal }: { signal?: AbortSignal } = {},
) {
  signal?.throwIfAborted();
  if (!(file instanceof File) || file.size > maxImage)
    throw Error("Choose an image up to 20 MB.");
  const { bitmap, width, height } = await dispatch<{
    bitmap: ImageBitmap;
    width: number;
    height: number;
  }>({ kind: "preview", file }, signal);
  return {
    draw(
      canvas: HTMLCanvasElement,
      crop: Extract<Resize, { mode: "crop" }>,
      format: Format,
    ) {
      const { resize } = imageOptions.parse({ resize: crop, format });
      if (resize?.mode !== "crop" || !bitmap.width)
        throw Error("Expected an open preview and crop settings.");
      // Compute the crop before scaling to account for thumbnail rounding.
      const { sx, sy, sw, sh } = imageLayout(width, height, resize);
      const scale = Math.min(1, 512 / Math.max(resize.width, resize.height));
      canvas.width = Math.max(1, Math.round(resize.width * scale));
      canvas.height = Math.max(1, Math.round(resize.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw Error("Canvas unavailable in this browser.");
      if (format === "jpeg") {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      const rx = bitmap.width / width,
        ry = bitmap.height / height;
      ctx.drawImage(
        bitmap,
        sx * rx,
        sy * ry,
        sw * rx,
        sh * ry,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    },
    close() {
      bitmap.close();
    },
  };
}

async function dispatch<T>(
  job: Job | { kind: "preview"; file: File },
  signal?: AbortSignal,
) {
  const isolated = job.kind === "script" || job.kind === "function";
  const worker = isolated ? new ScriptWorker() : new RunWorker();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: () => void = () => {};
  try {
    return await new Promise<T>((resolve, reject) => {
      abort = () => reject(signal?.reason);
      signal?.addEventListener("abort", abort, { once: true });
      timer = setTimeout(
        () => reject(Error("Time limit reached. Try a smaller input.")),
        isolated ? 5000 : 20000,
      );
      worker.onmessage = ({ data }) =>
        data.error ? reject(Error(data.error)) : resolve(data.result);
      worker.onerror = worker.onmessageerror = () =>
        reject(Error("Unable to run the utility in this browser."));
      worker.postMessage(job);
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
    worker.terminate();
  }
}
