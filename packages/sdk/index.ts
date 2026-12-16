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
  type Listing,
  type Field,
  type FunctionCase,
  type FunctionTool,
  type Values,
  validateValues,
  type DiscoveryEntry,
  type Input,
  type Format,
  type Resize,
  type QualityReport,
} from "@couldya/protocol";
export {
  createFunction,
  editChoice,
  isFunction,
  parseFunction,
} from "./functions";
export { checkFunction } from "./checkFunction";
export { run, prepareCropPreview } from "@couldya/engine";
export { imageRecipe, parseImageRecipe } from "./imageRecipe";

/** Match declared diagnostics without changing the raw text contract for pipelines. */
export function getDiagnostic(
  tool: import("@couldya/protocol").Tool,
  result: string,
  input: string,
) {
  if (tool.recipe.kind !== "script") return null;
  const diagnostic = tool.recipe.diagnostics?.find((d) => d.text === result);
  if (!diagnostic) return null;
  if (diagnostic.syntax === "json") {
    // Native parser messages may quote private input. Only extract coordinates.
    try {
      JSON.parse(input);
    } catch (e) {
      if (e instanceof SyntaxError) {
        const pos = /\(line (\d+) column (\d+)\)$/.exec(e.message);
        if (pos)
          return result + " Check line " + pos[1] + ", column " + pos[2] + ".";
        if (e.message === "Unexpected end of JSON input")
          return result + " Check the end of the input.";
      }
    }
  }
  return result;
}
export {
  createCatalog,
  qualityForBuild,
  searchMetadata,
  searchTasks,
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
