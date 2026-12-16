import { transform } from "./job";
import {
  imageTypes,
  maxImage,
  maxImagePixels,
  maxImageSide,
} from "@couldya/protocol/limits";
import type { Job } from "@couldya/protocol";
import { encodeImage } from "./encode";
import { imageLayout } from "./geometry";
async function run(
  job:
    Extract<Job, { kind: "image" | "text" }> | { kind: "preview"; file: File },
) {
  if (job.kind === "text") return transform(job.text, job.steps);
  const { file } = job;
  if (file.size > maxImage || !imageTypes.includes(file.type))
    throw Error("Choose a PNG, JPEG or WebP up to 20 MB.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error("Unable to decode this image. Try a different file.");
  });
  const { width, height } = bitmap;
  try {
    if (
      width * height > maxImagePixels ||
      Math.max(width, height) > maxImageSide
    )
      throw Error(
        "Use an image under 25 megapixels and 16,384 pixels per side.",
      );
    const layout = imageLayout(
      width,
      height,
      job.kind === "preview"
        ? { mode: "fit", width: 1024, height: 1024 }
        : job.resize,
    );
    const canvas = new OffscreenCanvas(layout.width, layout.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Canvas unavailable in this browser.");
    if (
      job.kind === "image" &&
      (job.format === "jpeg" || job.resize?.mode === "pad")
    ) {
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.imageSmoothingQuality = "high";
    const { sx, sy, sw, sh, dx, dy, dw, dh } = layout;
    ctx.drawImage(bitmap, sx, sy, sw, sh, dx, dy, dw, dh);
    if (job.kind === "preview")
      return { bitmap: canvas.transferToImageBitmap(), width, height };
    return await encodeImage(
      canvas,
      job.format,
      job.quality,
      job.maxOutputKB,
      !!job.resize,
    );
  } finally {
    bitmap.close();
  }
}
self.onmessage = async ({ data }: MessageEvent<Parameters<typeof run>[0]>) => {
  try {
    const result = await run(data);
    if (typeof result === "object" && "bitmap" in result) {
      self.postMessage({ result }, { transfer: [result.bitmap] });
    } else self.postMessage({ result });
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : "Unable to run utility.",
    });
  }
};
