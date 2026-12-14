// Workers import only the limits, without bundling the schema validator again.
export const maxPackage = 16384;
export const maxText = 200000;
export const maxImage = 20 * 1024 * 1024;
export const maxImagePixels = 25_000_000;
export const maxImageSide = 16_384;
export const imageTypes: readonly string[] = Object.freeze([
  "image/png",
  "image/jpeg",
  "image/webp",
]);
