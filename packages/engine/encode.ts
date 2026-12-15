import type { Format } from "@couldya/protocol";

/** Search integer quality settings without resizing or returning oversized bytes. */
export async function encodeImage(
  canvas: Pick<OffscreenCanvas, "convertToBlob">,
  format: Format,
  quality: number,
  maxOutputKB?: number,
  resized = false,
) {
  async function encode(q: number) {
    const type = "image/" + format;
    const blob = await canvas.convertToBlob({ type, quality: q / 100 });
    if (blob.type !== type || !blob.size)
      throw Error(
        "This browser cannot encode " + format + ". Try another format.",
      );
    return blob;
  }

  const first = await encode(quality);
  if (maxOutputKB === undefined) return first;
  const limit = maxOutputKB * 1000;
  if (first.size <= limit) return first;

  // PNG has no lossy quality control. For JPEG and WebP, keep the best
  // measured fit. Browser encoders need not be strictly monotone.
  let smallest = first.size;
  if (format !== "png" && quality > 1) {
    let best = await encode(1);
    smallest = Math.min(smallest, best.size);
    if (best.size <= limit) {
      let low = 1,
        high = quality;
      while (high - low > 1) {
        const mid = Math.floor((high + low) / 2);
        const candidate = await encode(mid);
        if (candidate.size <= limit) {
          best = candidate;
          low = mid;
        } else high = mid;
      }
      return best;
    }
  }
  throw Error(
    "Couldn’t fit this image within " +
      maxOutputKB +
      (resized
        ? " KB at the chosen dimensions. "
        : " KB at its original dimensions. ") +
      "The smallest attempt was " +
      Math.ceil(smallest / 1000) +
      " KB. Try smaller dimensions or a different format.",
  );
}
