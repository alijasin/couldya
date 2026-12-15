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
