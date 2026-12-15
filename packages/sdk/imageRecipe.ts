import {
  imageOptions,
  validateTool,
  type Format,
  type Resize,
} from "@couldya/protocol";

// Links describe fixed operations only. Never deserialize a package from a URL.
export function imageRecipe(
  format: Format,
  limitKB?: number,
  options: { resize?: Resize; quality?: number } = {},
) {
  const validated = imageOptions.safeParse({ ...options, format, limitKB });
  if (!validated.success) throw Error("Invalid image recipe settings.");
  const { resize, quality } = validated.data;
  const legacy =
    format !== "png" &&
    limitKB !== undefined &&
    !resize &&
    quality === undefined;
  const size = resize ? resize.width + "x" + resize.height : "original";
  const placement =
    resize?.mode === "crop"
      ? "/crop/" + resize.x + "/" + resize.y
      : resize
        ? "/" + resize.mode
        : "";
  const path =
    [format, limitKB ?? "any", quality ?? "auto", size].join("/") + placement;
  const hash = legacy
    ? "#/image/v1/" + format + "/" + limitKB
    : "#/image/v2/" + path;
  const name =
    format.toUpperCase() +
    (resize ? " " + size + " " + resize.mode : "") +
    (limitKB ? " up to " + limitKB + " KB" : "");
  const description = resize
    ? {
        fit: "Fit within " + size + " px without enlarging.",
        pad: "Fill " + size + " px with white padding.",
        crop: "Crop to " + size + " px.",
      }[resize.mode]
    : "Keep the original dimensions.";
  const tool = validateTool({
    schema: 1,
    id: legacy
      ? "fit-" + format + "-" + limitKB + "kb"
      : "img-" + path.replaceAll("/", "-"),
    name,
    version: "1.0.0",
    description: legacy
      ? "Compress an image to at most " +
        limitKB +
        " KB without changing its dimensions."
      : description + (limitKB ? " Maximum " + limitKB + " KB." : ""),
    permissions: [],
    recipe: {
      kind: "image",
      formats: [format],
      quality: quality ?? (limitKB || format === "png" ? 100 : 90),
      maxOutputKB: limitKB,
      resize,
    },
  });
  return { format, limitKB, resize, quality, tool, hash };
}

export function parseImageRecipe(hash: string) {
  const invalid = new Error("Invalid image recipe link.");
  if (typeof hash !== "string" || hash.length > 80) throw invalid;
  const legacy = /^#\/image\/v1\/(jpeg|webp)\/([1-9]\d{0,4})$/.exec(hash);
  if (legacy) return imageRecipe(legacy[1] as Format, Number(legacy[2]));
  const [prefix, route, version, format, cap, quality, size, mode, x, y] =
    hash.split("/");
  if (prefix !== "#" || route !== "image" || version !== "v2" || !size)
    throw invalid;
  const [width, height] = size.split("x").map(Number);
  const resize =
    size === "original"
      ? undefined
      : {
          width,
          height,
          mode,
          ...(mode === "crop" && { x: Number(x), y: Number(y) }),
        };
  const parsed = imageOptions.safeParse({
    format,
    limitKB: cap === "any" ? undefined : Number(cap),
    quality: quality === "auto" ? undefined : Number(quality),
    resize,
  });
  if (!parsed.success) throw invalid;
  const settings = parsed.data;
  const recipe = imageRecipe(settings.format, settings.limitKB, {
    resize: settings.resize,
    quality: settings.quality,
  });
  // Reject aliases, unknown fields, missing parameters and noncanonical numbers.
  if (recipe.hash !== hash) throw invalid;
  return recipe;
}
