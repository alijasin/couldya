import {
  maxPackage,
  parsePackage,
  validateTool,
  type FunctionTool,
  type Tool,
} from "@couldya/protocol";

const prefix = "#/function/v1/";

// Links carry a complete public package. No runtime inputs or execution.
export function createFunction(value: unknown) {
  const tool = validateTool(value);
  if (!isFunction(tool)) throw Error("Expected a function package.");
  const bytes = new TextEncoder().encode(JSON.stringify(tool));
  const encoded = btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  return { tool, hash: prefix + encoded };
}

export function isFunction(tool: Tool): tool is FunctionTool {
  return tool.recipe.kind === "function";
}

export function parseFunction(hash: string): FunctionTool {
  try {
    if (
      typeof hash !== "string" ||
      !hash.startsWith(prefix) ||
      hash.length > prefix.length + Math.ceil((maxPackage * 4) / 3)
    )
      throw Error();
    const payload = hash.slice(prefix.length);
    if (!/^[\w-]+$/.test(payload)) throw Error();
    const binary = atob(payload.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    const tool = parsePackage(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    );
    const recipe = createFunction(tool);
    if (recipe.hash !== hash) throw Error();
    return recipe.tool;
  } catch {
    throw Error("This function link is invalid or unsupported.");
  }
}

// Only package metadata enters a remix. Never infer new examples or run source.
export function editChoice(
  value: unknown,
  key: string,
  option: string,
  replace?: string,
) {
  const { tool } = createFunction(value);
  const { fields, examples } = tool.recipe;
  const field = fields.find((f) => f.key === key);
  if (field?.type !== "choice") throw Error("Choose a field with options.");
  const next = typeof option === "string" ? option.trim() : "";
  if (!next || next.length > 64)
    throw Error("Enter an option from 1 to 64 characters.");
  if (field.options.includes(next)) throw Error("That option already exists.");
  if (replace === undefined) {
    if (field.options.length >= 16)
      throw Error("This field already has 16 options. Replace one instead.");
    field.options.push(next);
  } else {
    const index = field.options.indexOf(replace);
    if (index < 0) throw Error("Choose an existing option to replace.");
    const affected = examples.flatMap((ex, i) =>
      ex.values[key] === replace ? [`#${i + 1} “${ex.name}”`] : [],
    );
    if (affected.length)
      throw Error(
        `“${replace}” is used by example ${affected.join(", ")}. Add a new option or edit the package to update the example inputs and expected results together.`,
      );
    field.options[index] = next;
  }
  return createFunction(tool);
}
