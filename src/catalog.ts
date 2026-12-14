import { parsePackage, type Tool } from "./package";
const prefix = "couldya:v1:";
export const shared = Object.values(
  import.meta.glob("../catalog/*.couldya.json", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
).map((raw) => parsePackage(String(raw)));
export function readLocal() {
  const tools: Tool[] = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue;
    try {
      const tool = parsePackage(localStorage.getItem(key)!);
      if (key === prefix + tool.id) tools.push(tool);
    } catch {
      /* Ignore corrupted entries without hiding valid tools. */
    }
  }
  return tools;
}
export function saveLocal(tool: Tool, previous?: Tool) {
  if (shared.some((t) => t.id === tool.id))
    throw Error("This ID belongs to a shared utility. Use another ID.");
  const old = localStorage.getItem(prefix + tool.id);
  if (old !== (previous ? JSON.stringify(previous) : null))
    throw Error("The catalog changed. Refresh and retry.");
  localStorage.setItem(prefix + tool.id, JSON.stringify(tool));
}
export function removeLocal(tool: Tool) {
  localStorage.removeItem(prefix + tool.id);
}
