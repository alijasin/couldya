import { transform } from "./job";
import {
  imageTypes,
  maxImage,
  maxImagePixels,
  maxImageSide,
} from "@couldya/protocol/limits";
import type { Job } from "@couldya/protocol";
async function run(job: Exclude<Job, { kind: "script" }>) {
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
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Canvas unavailable in this browser.");
    if (format === "jpeg") {
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(bitmap, 0, 0);
    const type = "image/" + format;
    const blob = await canvas.convertToBlob({ type, quality: quality / 100 });
    if (blob.type !== type)
      throw Error(
        "This browser cannot encode " + format + ". Try another format.",
      );
    return blob;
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
