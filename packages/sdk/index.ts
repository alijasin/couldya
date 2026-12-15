export {
  parsePackage,
  describeTool,
  validateTool,
  packageSchema,
  steps,
  maxText,
  maxPackage,
  maxImage,
  type Tool,
  type DiscoveryEntry,
  type Input,
  type Format,
  type QualityReport,
} from "@couldya/protocol";
export { run } from "@couldya/engine";
export { imageRecipe, parseImageRecipe } from "./imageRecipe";
export {
  createCatalog,
  qualityForBuild,
  searchMetadata,
  runnerBuild,
  manifestSha256,
  verifyManifest,
  type CatalogSearch,
} from "./catalog";

/** Create a synthetic transparent PNG without opening a file or a connection. */
export async function sampleImage() {
  const canvas = new OffscreenCanvas(240, 160);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ff8b38";
  ctx.beginPath();
  ctx.arc(120, 80, 56, 0, Math.PI * 2);
  ctx.fill();
  return new File([await canvas.convertToBlob()], "circle.png", {
    type: "image/png",
  });
}
