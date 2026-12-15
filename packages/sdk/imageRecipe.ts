import { maxOutputKB, validateTool } from "@couldya/protocol";

// Links describe fixed operations only. Never deserialize a package from a URL.
export function imageRecipe(format: "jpeg" | "webp", limitKB: number) {
  if (format !== "jpeg" && format !== "webp")
    throw Error("Choose JPEG or WebP.");
  if (!maxOutputKB.safeParse(limitKB).success)
    throw Error("Enter a whole number from 1 to 20,000 KB.");
  const tool = validateTool({
    schema: 1,
    id: "fit-" + format + "-" + limitKB + "kb",
    name: format.toUpperCase() + " up to " + limitKB + " KB",
    version: "1.0.0",
    description:
      "Compress an image to at most " +
      limitKB +
      " KB without changing its dimensions.",
    permissions: [],
    recipe: {
      kind: "image",
      formats: [format],
      quality: 100,
      maxOutputKB: limitKB,
    },
  });
  return {
    format,
    limitKB,
    tool,
    hash: "#/image/v1/" + format + "/" + limitKB,
  };
}

export function parseImageRecipe(hash: string) {
  const match =
    typeof hash === "string" &&
    /^#\/image\/v1\/(jpeg|webp)\/([1-9]\d{0,4})$/.exec(hash);
  if (!match || !maxOutputKB.safeParse(Number(match[2])).success)
    throw Error("Invalid image recipe link.");
  return imageRecipe(match[1] as "jpeg" | "webp", Number(match[2]));
}
