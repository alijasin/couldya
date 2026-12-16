import { taskPageSchema, validateTool, type Tool } from "@couldya/protocol";
import { parseImageRecipe } from "./imageRecipe.ts";

// A preview is never a listing. Only the reviewed registry feeds the public build.
export function prepareTaskPage(raw: unknown, tools: readonly Tool[]) {
  const task = taskPageSchema.parse(raw);
  const target = tools.find((t) => t.id === task.toolId);
  if (!target) throw Error("Unknown task utility.");
  const tool = validateTool(target);
  if (task.recipeHash !== undefined) {
    if (tool.id !== "image-converter" || tool.recipe.kind !== "image")
      throw Error("Only the image converter accepts a preset.");
    const recipe = parseImageRecipe(task.recipeHash);
    if (
      !tool.recipe.formats.includes(recipe.format) ||
      task.recipeHash !== recipe.hash
    )
      throw Error("Unsupported image preset.");
  }
  return {
    ...task,
    path: "tasks/" + task.slug + "/",
    route: task.recipeHash ?? "#/catalog/" + tool.id,
  };
}
export type TaskPage = ReturnType<typeof prepareTaskPage>;
