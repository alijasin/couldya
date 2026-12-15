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
async function run(job: Extract<Job, { kind: "image" | "text" }>) {
  if (job.kind === "text") return transform(job.text, job.steps);
  const { file, quality, format } = job;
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
    const layout = imageLayout(width, height, job.resize);
    const canvas = new OffscreenCanvas(layout.width, layout.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Canvas unavailable in this browser.");
    if (format === "jpeg" || job.resize?.mode === "pad") {
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.imageSmoothingQuality = "high";
    const { sx, sy, sw, sh, dx, dy, dw, dh } = layout;
    ctx.drawImage(bitmap, sx, sy, sw, sh, dx, dy, dw, dh);
    return await encodeImage(
      canvas,
      format,
      quality,
      job.maxOutputKB,
      !!job.resize,
    );
  } finally {
    bitmap.close();
  }
}
self.onmessage = async ({ data }: MessageEvent<Parameters<typeof run>[0]>) => {
  try {
    self.postMessage({ result: await run(data) });
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : "Unable to run utility.",
    });
  }
};
